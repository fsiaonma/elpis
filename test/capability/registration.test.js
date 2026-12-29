const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { format } = require('node:util');
const { setTimeout: delay } = require('node:timers/promises');
const { NestFactory } = require('@nestjs/core');
const {
	queryCapability, queryCapabilityImpact, LangGraphOrchestratorService, observeCapabilityRun, ToolRegistryService
} = require('@fsiaonma/elpis/nest');
const { AppModule } = require('../../dist/app.module');
const { SkillScannerService } = require('../../dist/ai/skill/skill-scanner.service');
const { AgentScannerService } = require('../../dist/ai/agent/agent-scanner.service');
const { McpRegistryService } = require('../../dist/ai/mcp/mcp-registry.service');
const { TraceService } = require('../../dist/ai/trace/trace.service');

const name = 'read-stock';
const definition = {
	id: 'stock.read', purpose: '查库存', contract: 'Stock', implementation: 'Stock.read', skills: [name]
};
const expected = { expectedRevision: 'v1' };
const clerk = { name: 'clerk', skills: [name], tools: [], prompt: 'private-prompt' };
const tool = { name, description: 'tool', inputSchema: { type: 'object', title: 'private-schema' } };

function marked(revision = 'v1') {
	return { ...tool, description: 'skill', capability: { definition, revision }, execute: async () => 1 };
}

function binding(app, items = [definition], options = expected) {
	return queryCapability(definition.id, items, app, options).bindings[0];
}

function fixture(file, data) {
	fs.writeFileSync(file, 'module.exports = {};');
	Object.assign(require(path.resolve(file)), data);
}

describe('V3-11 名称注册、声明与执行', function() {
	this.timeout(15000);
	let tmp, cwd, warn, warnings, apps, schemas;
	beforeEach(() => {
		cwd = process.cwd();
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-binding-'));
		apps = [];
		schemas = [];
		warnings = [];
		warn = console.warn;
		console.warn = (...args) => warnings.push(format(...args));
	});
	afterEach(async () => {
		console.warn = warn;
		try {
			for (const app of apps) await app.close();
		} finally {
			process.chdir(cwd);
			fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
		}
	});

	async function start(skills = [marked()], agents = [clerk]) {
		process.chdir(fs.mkdtempSync(path.join(tmp, 'app-')));
		for (const dir of ['config', 'dist/agents', 'dist/skills']) fs.mkdirSync(dir, { recursive: true });
		class LocalModel {
			async chat(messages, options) {
				if (messages.at(-1).role === 'tool') return { role: 'assistant', content: 'ok' };
				schemas.push((options.tools || []).map(entry => entry.function.description));
				return { role: 'assistant', content: '', tool_calls: [{
					id: 'read', type: 'function', function: { name, arguments: '{}' }
				}] };
			}
		}
		fixture('config/config.local.js', {});
		fixture('config/config.default.js', { ai: { llm: { default: 'local', models: { local: { use: LocalModel } } } } });
		skills.forEach((item, i) => fixture('dist/skills/' + i + '.skill.js', item));
		agents.forEach((item, i) => fixture('dist/agents/' + i + '.agent.js', item));
		fs.writeFileSync('dist/skills/bad.skill.js', "throw new Error('private-error');");
		const app = await NestFactory.createApplicationContext(AppModule.register(), { logger: false, abortOnError: false });
		apps.push(app);
		return app;
	}

	async function run(app, stream = false) {
		const runtime = app.get(LangGraphOrchestratorService);
		let result;
		if (!stream) result = await runtime.run('clerk', 'read');
		else {
			for await (const event of runtime.streamRun('clerk', 'read')) {
				if (event.event === 'done') result = event.data;
			}
		}
		const traces = app.get(TraceService);
		for (let i = 0; i < 200 && traces.activeRuns.has(result.runId); i++) await delay(5);
		assert.equal(traces.activeRuns.has(result.runId), false);
		return traces.load(result.runId);
	}

	it('未知与已检查缺失分开，旧查询不增加字段，读取失败保留另一来源', async () => {
		const cold = { get: Type => new Type() };
		for (const app of [undefined, cold, { get() { throw Error('private-error'); } }]) {
			assert.deepEqual(binding(app).verification, { state: 'unknown' });
		}
		const missing = await start([]);
		assert.equal(binding(missing).registration, 'missing');
		assert.deepEqual(binding(missing).verification, { state: 'missing' });
		const app = await start();
		const partial = { get(Type) { if (Type === AgentScannerService) throw Error('private-error'); return app.get(Type); } };
		assert.equal(binding(partial).registration, 'registered');
		assert.deepEqual(binding(partial).verification, { state: 'unknown' });
		assert.ok(!('verification' in queryCapability(definition.id, [definition], app).bindings[0]));
		assert.deepEqual(binding(app).verification, { state: 'matched' });
		assert.deepEqual(schemas, []);
	});

	it('不跨应用缓存，逐项检查标记与独立预期，影响查询沿用相同依据', async () => {
		const app = await start();
		const other = await start([marked('v2')]);
		const check = () => binding(app).verification;
		assert.deepEqual(binding(other).verification, { state: 'mismatch', fields: ['revision'] });
		assert.deepEqual(check(), { state: 'matched' });
		const report = queryCapabilityImpact(definition.id, [definition], other, expected);
		assert.deepEqual(report.view.bindings[0].verification, binding(other).verification);
		const strict = queryCapabilityImpact(definition.id, [definition], other, { ...expected, strict: true });
		assert.equal(strict.coverage.rescan, 'not-configured');
		assert.deepEqual(strict.view.bindings[0].verification, binding(other).verification);
		const invalid = queryCapabilityImpact(definition.id, [definition], app, { expectedRevision: undefined });
		assert.deepEqual(invalid.view.bindings[0].verification, { state: 'invalid' });
		const skill = app.get(SkillScannerService).get(name);
		for (const expectedRevision of [undefined, '', '../path', 'v1\n']) {
			assert.deepEqual(binding(app, [definition], { expectedRevision }).verification, { state: 'invalid' });
		}
		skill.capability = { definition: { ...definition, id: 'other', implementation: 'Other.read' }, revision: 'v2' };
		assert.deepEqual(check(), { state: 'mismatch', fields: ['id', 'implementation', 'revision'] });
		for (const invalid of [null, {}, { ...skill.capability, definition: { ...definition, skills: [] } },
			{ definition, revision: '/private-error' }]) {
			skill.capability = invalid;
			assert.deepEqual(check(), { state: 'invalid' });
		}
		Object.defineProperty(skill, 'capability', { get() { throw Error('private-error'); } });
		assert.deepEqual(check(), { state: 'invalid' });
		assert.deepEqual(schemas, []);
	});

	it('声明冲突只影响重叠的 Skill，按声明位置定位，保留重复 ID 错误码', async () => {
		const app = await start();
		const other = { ...definition, id: 'other' };
		const first = { ...definition, skills: [name, 'missing'] };
		const items = [first, other];
		const { bindings } = queryCapability(definition.id, items, app, expected);
		assert.deepEqual(bindings[0].verification, { state: 'conflict', conflicts: [
			{ kind: 'declaration', name, previous: 'definitions[0]', current: 'definitions[1]' }
		] });
		assert.equal(bindings[1].verification.state, 'missing');
		assert.equal(queryCapability('other', items, app, expected).bindings[0].verification.state, 'conflict');
		assert.throws(() => binding(app, [first, other, first]), { code: 'DUPLICATE_CAPABILITY_ID', positions: [0, 2] });
		assert.equal(binding(app, [first, { ...other, skills: [] }]).verification.state, 'matched');
	});

it('重复注册保留实际胜者并定位两端，覆盖掉的消费者仍有冲突，其他应用不受影响', async () => {
		const app = await start([marked('v0'), marked()], [clerk, { ...clerk, skills: [] }]);
		const { agents, verification } = binding(app);
		assert.deepEqual(agents, []);
		assert.equal(app.get(SkillScannerService).get(name).capability.revision, 'v1');
		assert.equal(verification.state, 'conflict');
		const duplicates = verification.conflicts;
		assert.equal(duplicates.length, 2);
		for (const [kind, key] of [['agent', 'clerk'], ['skill', name]]) {
			const previous = 'dist/' + kind + 's/0.' + kind + '.js';
			const current = 'dist/' + kind + 's/1.' + kind + '.js';
			assert.deepEqual(duplicates.find(item => item.kind === kind), { kind, name: key, previous, current });
			assert.ok(warnings.some(msg => msg.includes(previous) && msg.includes(current)));
		}
		assert.ok(!JSON.stringify([warnings, verification]).includes(tmp));
		assert.doesNotMatch(JSON.stringify([warnings, verification]), /private-|inputSchema|execute/);
		duplicates[0].current = 'private-mutated';
		assert.doesNotMatch(JSON.stringify(binding(app)), /private-/);
		assert.equal(binding(await start()).verification.state, 'matched');
	});

	it('多次覆盖逐次诊断，实际分派最后的 Skill，其他 Agent 的独立 Tool 不干扰绑定', async () => {
		const independent = { ...clerk, name: 'helper', skills: [], tools: [name] };
		const app = await start([marked('v0'), marked('v1'), marked('v2')], [clerk, independent]);
		const duplicate = binding(app).verification;
		assert.equal(duplicate.state, 'conflict');
		assert.equal(duplicate.conflicts[0].previous, 'dist/skills/1.skill.js');
		assert.equal(duplicate.conflicts[0].current, 'dist/skills/2.skill.js');
		assert.equal(warnings.filter(line => line.includes('1.skill.js')).length, 2);
		const [attempt] = observeCapabilityRun(await run(app), definition.id).attempts;
		assert.equal(attempt.revision, 'v2');
		const second = await start([marked()], [clerk, independent]);
		const registry = second.get(ToolRegistryService);
		for (let n = 0; n < 2; n++) registry.register({ ...tool, execute: async () => n });
		assert.equal(binding(second).verification.state, 'matched');
		assert.deepEqual(binding(second).agents, ['clerk']);
	});

	it('注册后对象损坏时，严格核验不能把错误的消费者或不可调用的 Skill 报为匹配', async () => {
		const app = await start();
		const entry = app.get(AgentScannerService).get('clerk');
		entry.name = 'renamed';
		assert.deepEqual(binding(app).verification, { state: 'unknown' });
		entry.name = 'clerk';
		const skill = app.get(SkillScannerService).get(name);
		skill.execute = null;
		assert.deepEqual(binding(app).verification, { state: 'invalid' });
		skill.name = 'renamed';
		assert.deepEqual(binding(app).verification, { state: 'unknown' });
	});

	it('重复工具保留包装用法，只诊断类别和序号，不输出 MCP 配置和参数', async () => {
		const registry = (await start()).get(ToolRegistryService);
		warnings.length = 0;
		const builtin = registry.listNames()[0];
		const source = { ...tool, name: builtin, source: 'mcp', execute: async () => 1 };
		new McpRegistryService().registerAll(registry, [{ serverName: 'example', url: 'private-url', tools: [source] }]);
		const mcp = 'mcp[0].tools[0]';
		assert.deepEqual(registry.conflict(builtin), { kind: 'tool', name: builtin, previous: 'builtin[0]', current: mcp });
		registry.register({ ...registry.get(builtin), execute: async () => 2 });
		assert.equal(await registry.get(builtin).execute(), 2);
		assert.deepEqual(registry.conflict(builtin), { kind: 'tool', name: builtin, previous: mcp, current: 'application[0]' });
		assert.equal(warnings.filter(line => line.includes(mcp)).length, 2);
		assert.doesNotMatch(JSON.stringify([warnings, registry.conflict(builtin)]), /private-|example|inputSchema|execute/);
		assert.equal(registry.conflict('other'), undefined);
	});

	it('同一 Agent 同名时仅暴露 Skill，普通及流式实际执行 Skill，缺失时不调用 Tool', async () => {
		let tools = 0;
		const both = { ...clerk, tools: [name] };
		for (const present of [true, false]) {
			const app = await start(present ? [marked()] : [], [both]);
			app.get(ToolRegistryService).register({ ...tool, execute: async () => ++tools });
			for (const stream of [false, true]) {
				const trace = await run(app, stream);
				assert.equal(tools, 0);
				assert.equal(observeCapabilityRun(trace, definition.id).attempts.length, Number(present));
				assert.deepEqual(schemas.pop(), present ? ['skill'] : []);
			}
			const { verification } = binding(app);
			assert.equal(verification.state, 'conflict');
			assert.equal(verification.conflicts[0].kind, 'skill-tool');
		}
	});

	it('读取分派当时的版本，旧记录不回填，当前装配变化不改写历史', async () => {
		let entry;
		const app = await start([{ ...marked(), execute: async () => {
			if (entry.capability) entry.capability.revision = 'v2';
			return 1;
		} }]);
		entry = app.get(SkillScannerService).get(name);
		const first = await run(app);
		assert.deepEqual(binding(app).verification, { state: 'mismatch', fields: ['revision'] });
		delete entry.capability;
		const unmarked = binding(app);
		assert.equal(unmarked.registration, 'registered');
		assert.deepEqual(unmarked.verification, { state: 'unmarked' });
		const old = await run(app, true);
		assert.ok(old.steps.some(step => step.type === 'skill' && step.name === name));
		entry.capability = marked().capability;
		assert.equal(binding(app).verification.state, 'matched');
		assert.equal(observeCapabilityRun(first, definition.id).attempts[0].revision, 'v1');
		assert.deepEqual(observeCapabilityRun(old, definition.id).attempts, []);
	});
});
