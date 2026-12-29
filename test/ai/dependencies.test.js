const assert = require('node:assert/strict');
const { packages } = require('../../package-lock.json');
const { createOrchestrator } = require('./_harness');
const { localOpenAI, completion } = require('./_local-openai');
const { resolveEmbedder } = require('../../dist/ai/rag/internal/load-embedding-config');

describe('V3-18 AI 依赖与兼容传输', function() {
	this.timeout(15000);
	it('生产锁不再依赖受影响的 LangSmith、Zod 或 uuid 版本', () => {
		const invalid = [];
		const minimum = new Map([['langsmith', '0.6.0'], ['zod', '4.6.6'], ['uuid', '11.1.1']]);
		for (const [path, pkg] of Object.entries(packages)) {
			const name = path.split('/').at(-1);
			if (pkg.dev || !minimum.has(name)) continue;
			// 这里只接受三段稳定版，再按数字比较。完整公告范围另用 npm audit 复验。
			assert.match(pkg.version, /^\d+\.\d+\.\d+$/, path);
			const below = pkg.version.localeCompare(minimum.get(name), 'en', { numeric: true }) < 0;
			const affectedUuid = name === 'uuid' && ['12.0.0', '13.0.0'].includes(pkg.version);
			if (below || affectedUuid) invalid.push(path + '@' + pkg.version);
		}
		assert.deepEqual(invalid, []);
	});

	it('流式运行保留模型、真实工具请求、参数、用量与同线程历史', async () => {
		const called = [];
		const tool = { name: 'lookup', description: 'public stock',
			inputSchema: { type: 'object', properties: { sku: { type: 'string', description: 'item' } },
				required: ['sku'], additionalProperties: false },
			async execute(args, ctx) { called.push({ args, user: ctx.context.user }); return { stock: 7 }; }
		};
		const first = { id: 'stock-id', type: 'function', function: { name: 'lookup', arguments: '{"sku":"A1"}' } };
		await localOpenAI((_, index) => index === 1 ? completion('', [first]) : completion('seven'), async (llm, requests) => {
			const memoryStore = {
				async load() { return this.row; },
				async save(row) { this.row = row; }
			};
			const { orchestrator } = createOrchestrator({
				agents: { clerk: { skills: ['lookup'], script: [] } }, skills: [tool],
				guardrail: { validateArguments: true }, memoryStore, llm
			});
			const events = [];
			for await (const item of orchestrator.streamRun('clerk', 'stock?', {
				threadId: 'stock', context: { user: 'u1' }
			})) events.push(item);
			assert.deepEqual(called, [{ args: { sku: 'A1' }, user: 'u1' }]);
			assert.equal(events.at(-1).event, 'done');
			assert.deepEqual(events.filter(x => x.event === 'delta').map(x => x.data.content), ['seven']);
			assert.deepEqual(events.at(-1).data.usage, { inputTokens: 6, outputTokens: 4, totalTokens: 10 });
			assert.equal(requests.length, 2);
			const fn = requests[0].body.tools[0].function;
			assert.equal(fn.name, 'lookup');
			assert.equal(fn.parameters.properties.sku.type, 'string');
			assert.equal(fn.parameters.properties.sku.description, 'item');
			assert.equal(fn.parameters.additionalProperties, false);
			assert.deepEqual(fn.parameters.required, ['sku']);
			assert.equal(requests[1].body.messages.at(-1).tool_call_id, 'stock-id');
			assert.deepEqual(JSON.parse(requests[1].body.messages.at(-1).content).result, { stock: 7 });
			const again = await orchestrator.run('clerk', 'repeat', 'stock');
			assert.equal(again.output, 'seven');
			assert.deepEqual(requests[2].body.messages.slice(-3).map(m => m.content), ['stock?', 'seven', 'repeat']);
			assert.ok(requests.every(r => r.authorized && r.path === '/v1/chat/completions' && r.body.model === 'test-model'));
		});
	});

	it('兼容网关只实现 Chat Completions 时，模型别名不会切换到 Responses', async () => {
		const reply = call => call.path === '/v1/chat/completions' ? completion('ok') :
			{ error: { message: 'unsupported endpoint' } };
		await localOpenAI(reply, async (llm, requests) => {
			llm.models.local.model = 'local-codex';
			const { orchestrator } = createOrchestrator({ agents: { clerk: { script: [] } }, llm });
			const result = await orchestrator.run('clerk', 'go');
			assert.equal(result.output, 'ok');
			assert.deepEqual(requests.map(r => [r.path, r.body.model]), [['/v1/chat/completions', 'local-codex']]);
		});
	});

	it('拒绝和在途取消均不产生回答或记忆，取消仍使用公开错误类型', async () => {
		const { AgentRunAbortedError } = require('@fsiaonma/elpis/nest');
		for (const cancel of [false, true]) {
			const controller = new AbortController();
			let saved = 0;
			await localOpenAI(() => {
				if (!cancel) return { error: { message: 'local rejection' } };
				controller.abort();
			}, async (llm, requests) => {
				const memoryStore = { async load() { return null; }, async save() { saved++; } };
				const { orchestrator } = createOrchestrator({ agents: { clerk: { script: [] } }, llm, memoryStore });
				await assert.rejects(orchestrator.run('clerk', 'go', { signal: controller.signal }),
					cancel ? AgentRunAbortedError : /local rejection/);
				assert.equal(requests.length, 1);
				assert.equal(saved, 0);
			});
		}
	});

	it('嵌入使用指定模型与 URL，空批次无请求，保持向量顺序', async () => {
		await localOpenAI(({ body }) => ({
			object: 'list', model: body.model, usage: { prompt_tokens: 3, total_tokens: 3 },
			data: [[1, 0], [0, 1]].map((v, index) => ({ object: 'embedding', index,
				embedding: body.encoding_format === 'base64' ? Buffer.from(new Float32Array(v).buffer).toString('base64') : v }))
		}), async (embedding, requests) => {
			const embedder = resolveEmbedder({ get: () => ({ embedding }) });
			assert.deepEqual(await embedder.embed([]), []);
			assert.deepEqual(await embedder.embed(['one', 'two']), [[1, 0], [0, 1]]);
			assert.equal(requests.length, 1);
			assert.ok(requests[0].authorized);
			assert.equal(requests[0].path, '/v1/embeddings');
			assert.equal(requests[0].body.model, 'test-model');
			assert.deepEqual(requests[0].body.input, ['one', 'two']);
		});
	});
});

it('DX-17 发布清单和生产锁排除未使用依赖，保留扫描器依赖', () => {
	const { dependencies } = require('../../package.json');
	const { packages } = require('../../package-lock.json');
	assert.deepEqual(dependencies, packages[''].dependencies);
	assert.ok(dependencies.glob);
	for (const name of ['generate-password', 'superagent', 'path']) {
		assert.equal(dependencies[name], undefined, name);
		const production = Object.entries(packages).filter(([dir, entry]) =>
			!entry.dev && dir.endsWith('node_modules/' + name));
		assert.deepEqual(production, [], name);
	}
});
