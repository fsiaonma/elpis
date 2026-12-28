const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { NestFactory } = require('@nestjs/core');
const { jobStart } = require('@fsiaonma/elpis');
const {
	ConfigService, LangGraphOrchestratorService, confirmedFeedbackCases, createFeedbackCandidates,
	guardrailBlocked, runAssertions, runInSandbox, stepsCalled, stepsSucceeded
} = require('@fsiaonma/elpis/nest');
const { AppModule } = require('../../dist/app.module');
const { AiController } = require('../../dist/ai/ai.controller');
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { MEMORY_STORE, TRACE_STORE } = require('../../dist/ai/store/store.interface');

class EchoHistory {
	async chat(messages) {
		const inputs = messages.filter(m => m.role === 'user').map(m => m.content);
		return { role: 'assistant', content: inputs.join('|') };
	}
}

async function server(input) {
	const app = await NestFactory.create(AppModule.register(), { abortOnError: false });
	try {
		await app.init();
		return await input(app);
	} finally {
		await app.close();
	}
}

function job(input) {
	return jobStart('check', { input });
}

describe('T04 Memory Store 替换', function() {
	const root = process.cwd();
	let dir;
	let ai;
	let instances;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-memory-'));
		process.chdir(dir);
		for (const sub of [ 'config', 'dist/jobs', 'dist/agents' ]) {
			fs.mkdirSync(sub, { recursive: true });
		}
		fs.writeFileSync('dist/jobs/check.job.js',
			"module.exports = { name: 'check', run(ctx) { return ctx.input(ctx); } };");
		fs.writeFileSync('dist/agents/echo.agent.js',
			"module.exports = { name: 'echo', prompt: 'echo', tools: [], skills: [] };");
		fs.writeFileSync('config/config.default.js', 'module.exports = { ai: {} };');
		fs.writeFileSync('config/config.local.js', 'module.exports = {};');
		ai = require(path.join(dir, 'config/config.default.js')).ai;
		ai.llm = { default: 'local', models: { local: { use: EchoHistory } } };
		instances = [];
	});

	afterEach(() => {
		process.chdir(root);
		fs.rmSync(dir, { force: true, recursive: true });
	});

	class TestStore {
		constructor(config) {
			this.config = config;
			this.calls = [];
			this.rows = new Map();
			instances.push(this);
		}
		async load(id) {
			this.calls.push([ 'load', id ]);
			return this.rows.get(id) ?? null;
		}
		async save(row) {
			this.calls.push([ 'save', row.threadId ]);
			this.rows.set(row.threadId, row);
		}
		onModuleDestroy() {
			this.closed = true;
		}
	}

	async function twoTurns(ctx) {
		const runtime = ctx.get(LangGraphOrchestratorService);
		const first = await runtime.run('echo', 'one', 'thread');
		assert.equal(first.output, 'one');
		let done;
		for await (const event of runtime.streamRun('echo', 'two', { threadId: first.threadId })) {
			if (event.event === 'done') done = event.data;
		}
		assert.equal(done.output, 'one|two');
		assert.equal(done.threadId, 'thread');
		// 等待异步 Trace 写完，再清理临时业务目录。
		const traces = ctx.get(TRACE_STORE);
		for (const { runId, output } of [ first, done ]) {
			let saved = await traces.load(runId);
			for (let i = 0; i < 100 && saved?.output !== output; i++) {
				await delay(5);
				saved = await traces.load(runId);
			}
			assert.equal(saved?.output, output);
		}
	}

	// 走真实运行入口，等最后一次异步写入结束，再从文件读取本轮 Trace。
	async function failedTurn(ctx, mode, threadId, expected, agent = 'echo') {
		const runtime = ctx.get(LangGraphOrchestratorService);
		const traces = ctx.get(TraceService);
		const input = `${mode}-${threadId}`;
		const events = [];
		try {
			await assert.rejects(async () => {
				if (mode === 'run') { return runtime.run(agent, input, threadId); }
				for await (const event of runtime.streamRun(agent, input, { threadId })) {
					events.push(event.event);
				}
			}, expected);
		} finally {
			for (let i = 0; traces.writes.size && i < 200; i++) { await delay(5); }
		}
		assert.ok(!events.includes('done'));
		assert.equal(traces.writes.size, 0);
		assert.equal(traces.activeRuns.size, 0, '失败运行应释放 Trace');
		const saved = fs.readdirSync('.elpis/trace')
			.map(name => JSON.parse(fs.readFileSync(path.join('.elpis/trace', name), 'utf8')))
			.filter(trace => trace.input === input);
		assert.equal(saved.length, 1);
		return saved[0];
	}

	for (const start of [server, job]) {
		it(`V3-12 ${start.name} 自定义 TraceStore 接收写入取消信号，应用关闭前等待最后保存`, async () => {
			const saved = [];
			ai.store = { trace: { use: class {
				async load(id) { return saved.find(row => row.runId === id) ?? null; }
				async save(row, signal) {
					await delay(15);
					assert.equal(signal.aborted, false);
					saved.push(row);
				}
			}, timeoutMs: 500, shutdownMs: 500 } };
			const result = await start(async ctx => {
				const runtime = ctx.get(LangGraphOrchestratorService);
				const options = { access: { scope: 'private-subject', authorize: action => action.type === 'run' } };
				await assert.rejects(runtime.run('echo', 'never', { access: { scope: 'x', authorize: () => false } }), /Access denied/);
				return runtime.run('echo', 'ok', options);
			});
			assert.equal(saved.at(-1).output, 'ok');
			assert.equal(saved.at(-1).runId, result.runId);
			assert.match(saved.at(-1).owner, /^[a-f0-9]{64}$/);
			assert.doesNotMatch(JSON.stringify(saved), /private-subject|never/);
			assert.equal(fs.existsSync('.elpis/trace'), false);
		});
	}

	it('Server 默认配置仍在文件中保存完整会话，threadEnabled 默认关闭', async () => {
		await server(async app => {
			assert.equal(app.get(AiController).agentConfig().data.threadEnabled, false);
			await twoTurns(app);
		});
		const saved = JSON.parse(fs.readFileSync('.elpis/memory/thread.json', 'utf8'));
		assert.equal(saved.threadId, 'thread');
		assert.equal(typeof saved.updatedAt, 'number');
		assert.deepEqual(saved.messages.map(m => m.content), [ 'one', 'one', 'two', 'one|two' ]);
	});

	it('Job 沿用旧文件路径和 maxTurns 消息条数', async () => {
		ai.store = { memory: { driver: 'file', path: './history', maxTurns: 2 } };
		await job(twoTurns);
		const saved = JSON.parse(fs.readFileSync('history/thread.json', 'utf8'));
		assert.deepEqual(saved.messages.map(m => m.content), [ 'two', 'one|two' ]);
		assert.equal(fs.existsSync('.elpis/memory'), false);
	});

	for (const start of [ server, job ]) {
		it(`${start.name} 读取异常和上下文构造异常释放 Trace，原实例可继续使用`, async () => {
			const failure = new Error('read failed');
			class ReadErrorStore extends TestStore {
				async load(id) {
					if (id === 'unavailable') { throw failure; }
					return super.load(id);
				}
			}
			ai.store = { memory: { use: ReadErrorStore } };
			await start(async ctx => {
				for (const mode of [ 'run', 'streamRun' ]) {
					const failed = await failedTurn(ctx, mode, 'unavailable', err => err === failure);
					assert.deepEqual(failed.steps, []);
					assert.ok(!('output' in failed));
					const missing = await failedTurn(ctx, mode, 'new', /agent not found/, 'missing');
					assert.deepEqual(missing.steps, []);
				}
				assert.equal(instances[0].rows.size, 0);
				await twoTurns(ctx);
			});
			assert.equal(instances.length, 1);
			assert.equal(instances[0].closed, true);
			assert.equal(fs.existsSync('.elpis/memory'), false);
		});

		it(`${start.name} 存储返回其他线程的检查点时停止，不调用模型也不写回`, async () => {
			let planned = 0;
			ai.llm.models.local.use = class extends EchoHistory {
				async chat(messages) { planned += 1; return super.chat(messages); }
			};
			class WrongThreadStore extends TestStore {
				async load() {
					return { threadId: 'other', messages: [ { role: 'user', content: 'other history' } ], updatedAt: 1 };
				}
			}
			ai.store = { memory: { use: WrongThreadStore } };
			await start(async ctx => {
				for (const mode of [ 'run', 'streamRun' ]) {
					const trace = await failedTurn(ctx, mode, 'requested', /threadId/);
					assert.deepEqual(trace.steps, []);
					assert.ok(!('output' in trace));
				}
			});
			assert.equal(planned, 0);
			assert.deepEqual(instances[0].calls, []);
			assert.equal(fs.existsSync('.elpis/memory'), false);
		});

		it(`${start.name} 写入异常传回调用方，已完成的模型 Trace 可读取`, async () => {
			const failure = new Error('save failed');
			class WriteErrorStore extends TestStore {
				async save() { throw failure; }
			}
			ai.store = { memory: { use: WriteErrorStore } };
			await start(async ctx => {
				for (const mode of [ 'run', 'streamRun' ]) {
					const saved = await failedTurn(ctx, mode, 'unsaved', err => err === failure);
					assert.equal(saved.output, saved.input);
					assert.equal(saved.steps.at(-1).type, 'final');
				}
			});
			assert.equal(instances[0].closed, true);
			assert.equal(fs.existsSync('.elpis/memory'), false);
		});

		it(`${start.name} 两种调用共用一个自定义实例，不创建文件记忆目录`, async () => {
			ai.store = { memory: { use: TestStore, path: './history', maxTurns: 2 } };
			await start(async ctx => {
				const store = ctx.get(MEMORY_STORE);
				assert.ok(store instanceof TestStore);
				assert.equal(store.config, ctx.get(ConfigService));
				assert.equal(fs.existsSync('history'), false);
				await twoTurns(ctx);
				assert.deepEqual(store.calls, [
					[ 'load', 'thread' ], [ 'save', 'thread' ], [ 'load', 'thread' ], [ 'save', 'thread' ]
				]);
				assert.deepEqual(store.rows.get('thread').messages, [
					{ role: 'user', content: 'two' }, { role: 'assistant', content: 'one|two' }
				]);
			});
			assert.equal(instances.length, 1);
			assert.equal(instances[0].closed, true);
			assert.equal(fs.existsSync('history'), false);
			assert.equal(fs.existsSync('.elpis/memory'), false);
			assert.equal(fs.existsSync('.elpis/vector'), true);
		});
	}

	it('在新进程先导入 Nest 入口再启动 Job，编排器和内置委派工具均可用', function() {
		this.timeout(10000);
		const child = spawnSync(process.execPath, [ '-e', `
			const assert = require('node:assert/strict');
			const api = require('@fsiaonma/elpis/nest');
			const { jobStart } = require('@fsiaonma/elpis');
			process.chdir(process.argv[1]);
			jobStart('check', { input(ctx) {
				assert.ok(ctx.get(api.LangGraphOrchestratorService) instanceof api.LangGraphOrchestratorService);
				assert.ok(ctx.get(api.ToolRegistryService).get('invoke_agent'));
				return 'ready';
			} }).then(result => {
				assert.equal(result, 'ready');
				console.log('job-ready');
			}).catch(error => { console.error(error); process.exitCode = 1; });
		`, dir ], { cwd: root, encoding: 'utf8', timeout: 8000 });
		assert.equal(child.status, 0, child.stderr);
		assert.match(child.stdout, /job-ready/);
	});

	it('重复启动 Job 时各自创建和释放实例', async () => {
		ai.store = { memory: { use: TestStore } };
		const first = await job(ctx => ctx.get(MEMORY_STORE));
		const second = await job(ctx => ctx.get(MEMORY_STORE));
		assert.notEqual(first, second);
		assert.deepEqual(instances.map(store => store.closed), [ true, true ]);
		assert.equal(fs.existsSync('.elpis/memory'), false);
	});

	it('T01～T06 Server 委派中拦截非法参数，沙箱失败后从文件 Trace 生成已审用例并在 Job 重放', async () => {
		const started = [], cleaned = [], modelMessages = [];
		const adapter = {
			async execute(request) {
				started.push({ request, at: Date.now() });
				if (started.length === 1) throw Error('private adapter detail');
				return 'summary ready';
			},
			async cleanup(id) { cleaned.push({ id, at: Date.now() }); }
		};
		function register(file, definition) {
			fs.writeFileSync(file, 'module.exports = {};');
			Object.assign(require(path.join(dir, file)), definition);
		}
		register('dist/agents/root.agent.js', { name: 'root', prompt: 'root', tools: [ 'invoke_agent' ], skills: [] });
		register('dist/agents/child.agent.js', { name: 'child', prompt: 'child', tools: [], skills: [ 'parse' ] });
		fs.mkdirSync('dist/skills');
		register('dist/skills/parse.skill.js', {
			name: 'parse', description: 'read document',
			inputSchema: { type: 'object', properties: {}, additionalProperties: false },
			execute: (_, ctx) => runInSandbox(adapter, {
				operation: 'parse_resume', inputRef: ctx.context.documentRef, runId: ctx.runId, signal: ctx.signal,
				limits: { timeoutMs: 500, cpuTimeMs: 100, memoryMb: 64, maxOutputBytes: 128 }
			})
		});
		function call(id, name, args) {
			return { id, type: 'function', function: { name, arguments: JSON.stringify(args) } };
		}
		ai.guardrail = { validateArguments: true };
		ai.store = { memory: { use: TestStore, maxTurns: 2 } };
		ai.llm.models.local.use = class {
			async chat(messages) {
				modelMessages.push(messages);
				const root = messages[0].content === 'root';
				const response = { role: 'assistant', content: '', usage: { inputTokens: 2, outputTokens: 1, totalTokens: 3 } };
				if (messages.at(-1).role !== 'tool') {
					response.tool_calls = root
						? [ call('delegate', 'invoke_agent', { agent: 'child', input: 'parse' }) ]
						: [ call('bad', 'parse', { inputRef: 'model-choice' }), call('good', 'parse', {}) ];
				} else {
					const last = JSON.parse(messages.at(-1).content);
					if (root) response.content = last.result.output;
					else {
						assert.equal(JSON.parse(messages.at(-2).content).error.code, 'GUARDRAIL_BLOCKED');
						response.content = last.ok ? last.result : 'parse failed';
					}
				}
				return response;
			}
		};

		async function verify(ctx, result, index) {
			const service = ctx.get(TraceService);
			for (let i = 0; service.writes.size && i < 200; i++) { await delay(5); }
			assert.equal(service.activeRuns.size, 0);
			const store = ctx.get(TRACE_STORE);
			const root = await store.load(result.runId);
			const delegation = root.steps.find(s => s.type === 'delegation');
			const child = await store.load(delegation.childRunId);
			assert.deepEqual(root.steps, JSON.parse(JSON.stringify(result.steps)));
			assert.deepEqual(delegation.steps, child.steps);
			assert.equal(result.usage.totalTokens, 12);
			assert.equal(guardrailBlocked(root.steps), false);
			assert.ok(guardrailBlocked(child.steps));
			assert.equal(child.steps.find(s => s.type === 'guardrail').toolCallId, 'bad');
			assert.ok(stepsCalled(root.steps, [ 'parse' ]));
			assert.equal(stepsSucceeded(root.steps, [ 'parse' ]), index === 1);
			const [ skill ] = child.steps.filter(s => s.type === 'skill');
			assert.equal(started.length, index + 1);
			assert.equal(cleaned.length, started.length);
			const { request, at } = started[index];
			assert.equal(request.runId, child.runId);
			assert.equal(request.inputRef, 'private-doc');
			assert.equal(request.executionId, cleaned[index].id);
			assert.ok(delegation.startedAt <= skill.startedAt && skill.startedAt <= at);
			assert.ok(cleaned[index].at <= skill.endedAt && skill.endedAt <= delegation.endedAt);
			const memory = ctx.get(MEMORY_STORE);
			assert.deepEqual(memory.calls, [ [ 'load', 'shared' ], [ 'save', 'shared' ] ]);
			assert.deepEqual(memory.rows.get('shared').messages.map(m => m.content), [ root.input, root.output ]);
			assert.doesNotMatch(JSON.stringify([ root, child, modelMessages ]), /private/);
			return root;
		}

		const options = { threadId: 'shared', context: { documentRef: 'private-doc' } };
		const failed = await server(async app => {
			const runtime = app.get(LangGraphOrchestratorService);
			const events = [];
			for await (const event of runtime.streamRun('root', 'read sample', options)) {
				if (event.event === 'done') {
					assert.ok(events.some(s => s.type === 'guardrail' && s.parentRunId === event.data.runId));
					assert.doesNotMatch(JSON.stringify(events), /private/);
					return verify(app, event.data, 0);
				}
				events.push(event.data);
			}
			assert.fail('缺少 done 事件');
		});
		const feedback = [ 'user', 'observe', 'eval' ].map(source => ({
			runId: failed.runId, source, correction: 'summary ready|private note'
		}));
		const redact = ({ input, correction }) => ({ input, expectedText: correction.split('|')[0] });
		const [ delegation ] = failed.steps.filter(s => s.type === 'delegation');
		assert.throws(() => createFeedbackCandidates(failed, [ { ...feedback[0], runId: delegation.childRunId } ], redact), /runId/);
		const candidates = createFeedbackCandidates(failed, feedback, redact);
		assert.equal(candidates.length, 1);
		assert.deepEqual(confirmedFeedbackCases(candidates), []);
		const [ approved ] = confirmedFeedbackCases(candidates, [
			{ candidateId: candidates[0].id, reviewerId: 'offline-review', status: 'confirmed' }
		]);
		assert.doesNotMatch(JSON.stringify([ candidates, approved ]), /private/);
		assert.equal(runAssertions(failed, approved.assert).pass, false);
		const replay = await job(async ctx => {
			const runtime = ctx.get(LangGraphOrchestratorService);
			const result = await runtime.run(approved.agent, approved.input, { ...options, signal: ctx.signal });
			assert.deepEqual(await ctx.get(TRACE_STORE).load(failed.runId), failed);
			return verify(ctx, result, 1);
		});
		assert.ok(runAssertions(replay, approved.assert).pass);
		assert.notEqual(replay.runId, failed.runId);
		assert.notEqual(cleaned[0].id, cleaned[1].id);
		assert.deepEqual(instances.map(store => store.closed), [ true, true ]);
		assert.equal(fs.existsSync('.elpis/memory'), false);
	});

	it('无效类型或缺少 load / save 时启动失败，不回退到文件', async () => {
		for (const use of [ 'file', class { async load() {} }, class { async save() {} } ]) {
			ai.store = { memory: { use } };
			await assert.rejects(job(() => assert.fail('不应执行业务')), /ai\.store\.memory\.use/);
			assert.equal(fs.existsSync('.elpis/memory'), false);
		}
	});

	it('构造异常原样抛出，不回退到文件', async () => {
		const failed = new Error('store unavailable');
		ai.store = { memory: { use: class { constructor() { throw failed; } } } };
		await assert.rejects(job(() => assert.fail('不应执行业务')), err => err === failed);
		assert.equal(fs.existsSync('.elpis/memory'), false);
	});
});
