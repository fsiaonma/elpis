const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const { ModuleRef } = require('@nestjs/core');
const {
	jobStart, serverStart, queryCapability, bindCapability, ConfigService, ProjectService, RetrieverService,
	LangGraphOrchestratorService, ToolRegistryService, TraceService,
} = require('../../index');
const { AiController } = require('../../dist/ai/ai.controller');
const { McpLoader } = require('../../dist/ai/mcp/mcp.loader');
const { AgentScannerService } = require('../../dist/ai/agent/agent-scanner.service');
const { SkillScannerService } = require('../../dist/ai/skill/skill-scanner.service');
const { TRACE_STORE, MEMORY_STORE, VECTOR_STORE } = require('../../dist/ai/store/store.interface');
const { ViewController } = require('../../dist/modules/view/view.controller');

const definition = {
	id: 'demo.read', purpose: 'read', contract: 'Demo', implementation: 'Demo.read', skills: ['lookup'],
};

function checkOff(ctx) {
	const ref = ctx.get(ModuleRef);
	for (const token of [AiController, LangGraphOrchestratorService, ToolRegistryService, TraceService,
		AgentScannerService, SkillScannerService, McpLoader, TRACE_STORE, MEMORY_STORE]) {
		assert.throws(() => ref.get(token, { strict: false }), /could not find/i);
	}
	const [binding] = queryCapability(definition.id, [definition], ctx, { expectedRevision: 'v1' }).bindings;
	assert.equal(binding.agents, null);
	assert.equal(binding.registration, 'unknown');
	assert.equal(binding.verification.state, 'unknown');
}

describe('V3-13 按启动上下文选择 AI 运行时', function() {
	this.timeout(10000);
	const cwd = process.cwd();
	const env = { PORT: process.env.PORT, IP: process.env.IP };
	const off = { aiRuntime: false, name: 'demo', homePage: '/home' };
	let dir;
	let config;
	let business;
	function write(file, body) {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, body);
		return path.resolve(file);
	}

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-runtime-'));
		process.chdir(dir);
		Object.assign(process.env, { IP: '127.0.0.1', PORT: '0' });
		config = require(write('config/config.default.js', 'module.exports = { ai: {} };'));
		config.apiSignVerify = { whiteList: ['/api/ai/agent/config', '/api/demo'] };
		write('config/config.local.js', 'module.exports = {};');
		write('dist/jobs/probe.job.js', "module.exports = { name: 'probe', run: ctx => ctx.input(ctx) };");
		write('dist/agents/demo.agent.js', `
			require('node:fs').writeFileSync('agent.loaded', '');
			module.exports = { name: 'demo', skills: ['lookup'], tools: [], prompt: 'local' };`);
		write('dist/skills/lookup.skill.js', `
			require('node:fs').writeFileSync('skill.loaded', '');
			module.exports = { name: 'lookup', description: 'read', inputSchema: {}, execute() { return 7; } };`);
		business = write('dist/modules/demo.module.js', `
			require('node:fs').writeFileSync('business.loaded', '');
			const { Module, Controller, Get } = require(${JSON.stringify(require.resolve('@nestjs/common'))});
			class Demo {
				read() { return 7; }
				onModuleDestroy() { this.closed = true; }
			}
			class DemoController { read() { return 'demo'; } }
			Controller('api/demo')(DemoController);
			Get()(DemoController.prototype, 'read', Object.getOwnPropertyDescriptor(DemoController.prototype, 'read'));
			class DemoModule {}
			Module({ providers: [Demo], controllers: [DemoController] })(DemoModule);
			module.exports = { DemoModule, Demo };`);
	});

	afterEach(() => {
		process.chdir(cwd);
		for (const [key, value] of Object.entries(env)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it('错误选项在两种入口都早于业务模块和 Job 扫描失败', async () => {
		write('dist/jobs/broken.job.js', "throw Error('unexpected scan');");
		for (const aiRuntime of ['false', 0, null, {}]) {
			await assert.rejects(jobStart('probe', { bootstrap: { aiRuntime } }), /aiRuntime/);
			await assert.rejects(serverStart({ aiRuntime }), /aiRuntime/);
		}
		assert.equal(fs.existsSync('business.loaded'), false);
	});

	it('传统 Job 复用业务 DI 和 Core 授权，忽略闲置配置，异常退出也关闭上下文', async () => {
		config.ai.store = { trace: { use: 'invalid' }, memory: { path: 'unused/m' }, vector: 'unused/v' };
		config.ai.mcp = { enabled: true, servers: [{ name: 'invalid', command: 'unused', url: 'unused' }] };
		let service;
		await assert.rejects(jobStart('probe', { bootstrap: off, input: async ctx => {
			checkOff(ctx);
			assert.throws(() => ctx.get(RetrieverService));
			assert.throws(() => ctx.get(VECTOR_STORE));
			assert.equal(ctx.get(ConfigService).get('name'), 'demo');
			service = ctx.get(require(business).Demo);
			const read = bindCapability(definition, {
				parse: value => value, authorize: (_, caller) => caller.allowed,
				execute: () => service.read(), present: value => value,
			});
			await assert.rejects(read.invoke({}, {}), { code: 'CAPABILITY_FORBIDDEN' });
			assert.equal(await read.invoke({}, { allowed: true }), 7);
			throw Error('job failed');
		} }), /job failed/);
		assert.equal(service.closed, true);
		for (const file of ['agent.loaded', 'skill.loaded', '.elpis', 'unused']) assert.equal(fs.existsSync(file), false);
	});

	it('传统 Server 保留业务路由、页面和验签，AI 路由遵循已有回退，显式开启可恢复', async () => {
		config.ai.store = { trace: 'custom/t', memory: { path: 'custom/m' }, vector: 'custom/v' };
		const app = await serverStart(off);
		try {
			checkOff(app);
			assert.throws(() => app.get(AiController), /could not find/i);
			assert.ok(app.get(ProjectService));
			assert.ok(app.get(ViewController));
			const http = request(app.getHttpServer());
			await http.get('/api/demo').expect(200, 'demo');
			assert.equal((await http.get('/api/project')).body.code, 445);
			await http.get('/api/ai/agent/config').expect(302).expect('Location', '/home');
			for (const file of ['agent.loaded', 'skill.loaded', '.elpis', 'custom']) assert.equal(fs.existsSync(file), false);
		} finally {
			await app.close();
		}
		const enabled = await serverStart({ aiRuntime: true });
		try {
			assert.ok(enabled.get(AiController));
			await request(enabled.getHttpServer()).get('/api/ai/agent/config').expect(200);
			assert.deepEqual(fs.readdirSync('custom').sort(), ['m', 't', 'v']);
		} finally {
			await enabled.close();
		}
	});

	it('并行开关隔离，默认 Job 可运行本地 Agent，只有开启的上下文构造并关闭自定义存储', async () => {
		const events = [];
		function tracked(name) {
			return class Store {
				constructor() { events.push(name); }
				async save() { events.push('save-' + name); }
				async load() { return null; }
				onModuleDestroy() { events.push('close-' + name); }
			};
		}
		class Model {
			async chat() { return { role: 'assistant', content: 'ok' }; }
		}
		config.ai.store = { trace: { use: tracked('trace') }, memory: { use: tracked('memory') } };
		config.ai.llm = { default: 'local', models: { local: { use: Model } } };
		const plain = () => jobStart('probe', { bootstrap: off, input: checkOff });
		await Promise.all([plain(), jobStart('probe', { input: async ctx => {
			const [binding] = queryCapability(definition.id, [definition], ctx).bindings;
			assert.deepEqual(binding.agents, ['demo']);
			assert.equal(binding.registration, 'registered');
			assert.equal(ctx.get(RetrieverService).vectorStore, ctx.get(VECTOR_STORE));
			const result = await ctx.get(LangGraphOrchestratorService).run('demo', 'hello');
			assert.equal(result.output, 'ok');
			assert.equal((await ctx.get(TraceService).flush(result.runId)).persistence, 'saved');
		} })]);
		await plain();
		for (const name of ['trace', 'memory']) {
			assert.equal(events.filter(event => event === name).length, 1);
			assert.equal(events.filter(event => event === 'close-' + name).length, 1);
			assert.ok(events.includes('save-' + name));
			assert.ok(events.lastIndexOf('save-' + name) < events.indexOf('close-' + name));
		}
	});

	it('业务显式导入 RagModule 时，独立使用原向量配置，不启动其他存储或扫描器', async () => {
		class Embedder {
			async embed(texts) { return texts.map(() => [1, 0]); }
		}
		config.ai.embedding = { default: 'local', models: { local: { use: Embedder } } };
		config.ai.store = { vector: { path: 'custom/index' } };
		write('dist/modules/search.module.js', `
			const { Module } = require(${JSON.stringify(require.resolve('@nestjs/common'))});
			const { RagModule } = require(${JSON.stringify(require.resolve('../../nest'))});
			class SearchModule {}
			Module({ imports: [RagModule] })(SearchModule);
			module.exports = { SearchModule };`);
		write('kb/example.txt', 'local reference');
		await jobStart('probe', { bootstrap: off, input: async ctx => {
			const search = ctx.get(RetrieverService);
			assert.equal((await search.ingestFromDirectory('kb')).ingested, 1);
			assert.equal((await search.retrieve('local'))[0].text, 'local reference');
			checkOff(ctx);
		} });
		assert.deepEqual(fs.readdirSync('custom'), ['index']);
		for (const file of ['agent.loaded', 'skill.loaded', '.elpis']) assert.equal(fs.existsSync(file), false);
	});
});
