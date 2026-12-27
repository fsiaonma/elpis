const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { jobStart, serverStart } = require('../../index');
const { ConfigService, DatabaseProvider, LangGraphOrchestratorService, queryCapability } = require('../../nest');
const { AgentScannerService } = require('../../dist/ai/agent/agent-scanner.service');
const { SkillScannerService } = require('../../dist/ai/skill/skill-scanner.service');

describe('jobStart 一次性任务', function() {
	const root = process.cwd();
	let dir;
	let service;

	function write(file, contents) {
		const dest = path.resolve(dir, file);
		fs.mkdirSync(path.dirname(dest), { recursive: true });
		fs.writeFileSync(dest, contents);
		return dest;
	}

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-job-'));
		process.chdir(dir);
		write('config/config.default.js', 'module.exports = { demo: { value: 42 } };');
		write('config/config.local.js', 'module.exports = {};');
		write('model/bad/model.js', 'throw Error("job loaded the UI");');
		write('dist/jobs/ops/check.job.js',
			"exports.default = { name: 'check', run(ctx) { return ctx.input(ctx); } };");
		const file = write('dist/modules/demo/demo.module.js', `
			const { Module } = require(${JSON.stringify(require.resolve('@nestjs/common'))});
			class DemoService {
				constructor() { this.closed = false; }
				onModuleDestroy() { this.closed = true; }
			}
			class DemoModule {}
			Module({ providers: [ DemoService ] })(DemoModule);
			module.exports = { DemoModule, DemoService };
		`);
		service = require(file).DemoService;
	});

	afterEach(() => {
		process.chdir(root);
		fs.rmSync(dir, { force: true, recursive: true });
	});

	it('与 serverStart 并存，按名称执行嵌套任务，复用 Service、配置、Agent 和 Skill，全程不监听端口', async () => {
		assert.equal(typeof serverStart, 'function');
		write('dist/agents/example.agent.js',
			"module.exports = { name: 'example', skills: ['sum'], tools: [], prompt: 'example' };");
		write('dist/skills/sum.skill.js',
			"module.exports = { name: 'sum', description: 'sum', inputSchema: {}, execute() {} };");
		const listen = net.Server.prototype.listen;
		let instance;
		const result = { done: true };
		try {
			net.Server.prototype.listen = () => assert.fail('Job tried to listen on a port');
			const output = await jobStart('check', {
				bootstrap: { name: 'TestApp' },
				input: async (ctx) => {
					instance = ctx.get(service);
					assert.equal(instance.closed, false);
					assert.equal(ctx.name, 'check');
					assert.equal(ctx.signal.aborted, false);
					assert.equal(ctx.get(ConfigService).get('name'), 'TestApp');
					assert.equal(ctx.get(ConfigService).get('demo.value'), 42);
					assert.equal(typeof ctx.get(LangGraphOrchestratorService).run, 'function');
					assert.deepEqual(ctx.get(AgentScannerService).get('example').skills, [ 'sum' ]);
					assert.equal(ctx.get(SkillScannerService).get('sum').description, 'sum');
					return result;
				}
			});
			assert.equal(output, result);
			assert.equal(instance.closed, true);
		} finally {
			net.Server.prototype.listen = listen;
		}
	});

	it('V3-01 未初始化、缺少上下文和表已查但为空是三种取证条件。查询不自行扫描', () => {
		const agents = new AgentScannerService();
		const skills = new SkillScannerService();
		const context = { get: token => token === AgentScannerService ? agents : skills };
		const item = {
			id: 'inventory.read', purpose: '读取库存', contract: 'InventoryResult', implementation: 'Inventory.read',
			skills: ['lookup']
		};
		const lookup = ctx => queryCapability(item.id, [item], ctx).bindings[0];
		const initial = lookup();
		assert.deepEqual(initial, {
			skill: 'lookup', agents: null, registration: 'unknown', sources: { agents: null, registration: null }
		});
		assert.deepEqual(lookup(context), initial);
		skills.onModuleInit();
		assert.equal(lookup(context).registration, 'missing');
		assert.equal(lookup(context).agents, null);
		agents.onModuleInit();
		assert.deepEqual(lookup(context).agents, []);
		assert.deepEqual(lookup(), initial);
	});

	it('V3-01 按当前 Job 装配核对多项绑定，同名 Tool 和无关 Agent 不进入结果', async () => {
		const item = {
			id: 'inventory.read', purpose: '读取库存', contract: 'InventoryResult', implementation: 'Inventory.read',
			skills: ['lookup', 'invoke_agent', 'lookup']
		};
		const lookup = () => jobStart('check', { input: ctx => queryCapability(item.id, [item], ctx) });
		write('dist/agents/a.agent.js', "module.exports = { name: 'a', skills: ['lookup', 'lookup'], tools: [], prompt: 'private' };");
		write('dist/agents/b.agent.js', "module.exports = { name: 'b', skills: ['lookup'], tools: ['invoke_agent'], prompt: '' };");
		write('dist/agents/c.agent.js', "module.exports = { name: 'c', skills: ['Lookup'], tools: [], prompt: '' };");
		const file = write('dist/skills/lookup.skill.js', `module.exports = {
			name: 'lookup', description: 'private', inputSchema: {}, execute() { throw Error('unexpected'); }
		};`);
		const first = await lookup();
		assert.deepEqual(first.bindings.map(b => [b.skill, b.agents, b.registration]), [
			['lookup', ['a', 'b'], 'registered'], ['invoke_agent', [], 'missing']
		]);
		fs.unlinkSync(file);
		const second = await lookup();
		assert.equal(second.bindings[0].registration, 'missing');
		assert.equal(first.bindings[0].registration, 'registered');
	});

	it('同一个任务可再次执行，失败时回收实例并原样抛出业务错误', async () => {
		const error = new Error('job failed');
		let first;
		await assert.rejects(jobStart('check', {
			input(ctx) {
				first = ctx.get(service);
				throw error;
			}
		}), err => err === error);
		assert.equal(first.closed, true);
		const second = await jobStart('check', { input: ctx => ctx.get(service) });
		assert.notEqual(second, first);
		assert.equal(second.closed, true);
	});

	it('业务配置与运行时改动不会留在下一次任务中', async () => {
		write('config/config.default.js', 'module.exports = { ai: { model: { name: "base" } } };');
		const defaults = require('../../config/config.default.js');
		const run = () => jobStart('check', {
			input(ctx) {
				const model = ctx.get(ConfigService).get('ai.model');
				assert.equal(model.name, 'base');
				model.name = 'override';
			}
		});
		await run();
		await run();
		assert.equal(defaults.ai.model, undefined);
	});

	it('超时会通知业务，任务即使不主动返回也会拒绝并回收上下文', async () => {
		let ctx;
		let instance;
		await assert.rejects(jobStart('check', {
			timeoutMs: 15,
			input(context) {
				ctx = context;
				instance = ctx.get(service);
				return new Promise(() => {});
			}
		}), { name: 'TimeoutError' });
		assert.equal(ctx.signal.aborted, true);
		assert.equal(instance.closed, true);
	});

	it('调用方可提前或在运行时取消，取消原因保持不变', async () => {
		const controller = new AbortController();
		const reason = new Error('cancelled');
		let instance;
		const options = {
			signal: controller.signal,
			input(ctx) {
				instance = ctx.get(service);
				controller.abort(reason);
				return new Promise(() => {});
			}
		};
		await assert.rejects(jobStart('check', options), err => err === reason);
		assert.equal(instance.closed, true);
		await assert.rejects(jobStart('unknown', options), err => err === reason);
	});

	it('拒绝空名、未知名称、无效超时、重复注册和无效任务文件', async () => {
		await assert.rejects(jobStart(' '), /job name/);
		await assert.rejects(jobStart('missing'), /Unknown job: missing/);
		await assert.rejects(jobStart('check', { timeoutMs: 0 }), /timeoutMs/);
		await assert.rejects(jobStart('check', { timeoutMs: 2 ** 31 }), /timeoutMs/);
		write('dist/jobs/other.job.js', "module.exports = { name: 'check', run() {} };");
		await assert.rejects(jobStart('check'), /Duplicate job name: check/);
		write('dist/jobs/bad.job.js', "module.exports = { name: 'broken' };");
		await assert.rejects(jobStart('check'), /Invalid job in bad.job.js/);
	});

	it('业务模块加载异常直接报告，避免以缺少服务的状态继续执行', async () => {
		write('dist/modules/broken.module.js', 'throw Error("bad import");');
		await assert.rejects(jobStart('check'), /bad import/);
	});

	it('数据库连接池在 Nest 结束时释放', async () => {
		let destroyed = false;
		const provider = new DatabaseProvider({ get: () => undefined });
		await provider.onModuleDestroy();
		provider.db = { destroy: async () => { destroyed = true; } };
		await provider.onModuleDestroy();
		assert.equal(destroyed, true);
	});
});
