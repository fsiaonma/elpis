const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createCapabilitySnapshot, queryCapabilityImpact } = require('@fsiaonma/elpis/nest');

const root = path.resolve(__dirname, '../..');
const task = '调整项目摘要的首页字段';
const project = 'project.query';
const base = 'examples/project-query/app/modules/project-query/';
const controller = base + 'project-query.module.ts';
const service = base + 'project-query.ts';
const manifest = 'elpis.capabilities.json';
const snapshot = 'elpis.impact.json';
const definitions = require('../../elpis.capabilities.json');
const item = definitions.find(d => d.id === project);

function run(query, cwd = root, code = 0) {
	const p = spawnSync(process.execPath, [path.join(root, 'dist/cli.js'), 'capability', 'impact', query],
		{ cwd, encoding: 'utf8', timeout: 5000 });
	assert.ifError(p.error);
	assert.equal(p.status, code, p.stdout + p.stderr);
	assert.equal(p.stderr, '');
	assert.doesNotMatch(p.stdout, /fixture-secret|privatePrompt|private-record|process\.env|apiKey/);
	return JSON.parse(p.stdout);
}

describe('V3-04 影响范围与任务上下文', function() {
	this.timeout(10000);
	let dir;
	beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-impact-')); });
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
	const write = (name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value));

	function fixture() {
		for (const file of [manifest, snapshot, service, controller, item.rules, item.evidence, item.verify]) {
			fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
			fs.copyFileSync(path.join(root, file), path.join(dir, file));
		}
	}

	it('一次纯中文查询定位真实静态边、相关规则、历史决策和验收位置，离线不冒充真实装配', () => {
		const result = run(task);
		assert.equal(result.version, 1);
		assert.deepEqual(result.view.entries, ['GET /api/project-summary']);
		assert.equal(result.view.id, project);
		assert.equal(result.impact.source, snapshot);
		assert.equal(result.view.bindings[0].registration, 'unknown');
		assert.equal(result.view.bindings[0].agents, null);
		assert.deepEqual(result.view.gaps, ['authorization', 'execution', 'acceptance']);
		const { state, imports, knowledge } = result.impact;
		assert.equal(state, 'matched');
		assert.equal(imports.length, 1);
		assert.equal(imports[0].from, controller);
		assert.equal(imports[0].to, service);
		assert.match(imports[0].claimId, /^dep-\d+$/);
		const line = ref => fs.readFileSync(path.join(root, ref.file || ref.from), 'utf8').split('\n')[ref.line - 1];
		assert.match(line(imports[0]), /from '.\/project-query'/);
		assert.equal(knowledge[0].category, 'business_rule');
		for (const [category, file, expected] of [
			['business_rule', item.rules, /includeHomePage/],
			['decision', item.evidence, /保留.*menu/],
			['business_scenario', item.verify, /同一处字段规则/]
		]) {
			const ref = knowledge.find(x => x.category === category);
			assert.equal(ref.file, file);
			assert.match(line(ref), expected);
		}
		assert.equal(result.verification.acceptance, 'not-run');
		assert.deepEqual(result.verification.command, ['npm', 'run', 'verify:project.query']);
		assert.deepEqual(run(project).view, result.view);
		assert.equal(run('核对项目摘要旧菜单').impact.knowledge[0].category, 'decision');
	});

	it('程序查询复用相同输出。未知、并列和重复 ID 不产生猜测', () => {
		assert.equal(typeof queryCapabilityImpact, 'function');
		assert.equal(require('@fsiaonma/elpis').queryCapabilityImpact, queryCapabilityImpact);
		assert.deepEqual(run(task), { version: 1, ...queryCapabilityImpact(task, definitions) });
		assert.equal(run('天气预报', root, 1).error, 'CAPABILITY_NOT_FOUND');
		write(manifest, [item, { ...item, id: 'other' }]);
		assert.equal(run(task, dir, 1).error, 'AMBIGUOUS_CAPABILITY');
		assert.equal(run(project, dir).view.id, project);
		write(manifest, [item, item]);
		assert.equal(run(project, dir, 1).error, 'DUPLICATE_CAPABILITY_ID');
	});

	it('传统能力可在没有任何平台和注册表时定位。无关能力和原始任务不进入输出', () => {
		write(manifest, [{ id: 'books.lookup', purpose: '查询图书', contract: 'isbn', implementation: 'books.ts' },
			{ ...item, purpose: 'fixture-secret' }]);
		const report = run('需要更新图书查询 fixture-secret-never-echo', dir);
		assert.equal(report.view.id, 'books.lookup');
		assert.deepEqual(report.view.bindings, []);
		assert.deepEqual(report.impact, { state: 'absent' });
		assert.equal(report.verification.checks.verify, 'undeclared');
	});

	it('消费端可从审查过的证据生成一条可复验记录，不透传额外字段或越界行号', () => {
		const def = { id: 'stock.read', purpose: 'Read stock', implementation: 'stock.ts', contract: 'sku', rules: 'rules.md' };
		const read = name => fs.readFileSync(path.join(dir, name));
		write(manifest, [def]);
		for (const file of ['stock.ts', 'api.ts', 'rules.md']) fs.writeFileSync(path.join(dir, file), 'fixture-secret\n');
		const approved = {
			imports: [{ from: 'api.ts', claimId: 'dep-2', line: 1, text: 'fixture-secret' }],
			knowledge: [{ title: 'Read only', category: 'business_rule', line: 1, snippet: 'fixture-secret' }]
		};
		const row = createCapabilitySnapshot(def, approved, read);
		assert.doesNotMatch(JSON.stringify(row), /fixture-secret/);
		write(snapshot, { version: 1, items: [row] });
		assert.equal(run('read stock', dir).impact.state, 'matched');
		assert.equal(run('stock.other', dir, 1).error, 'CAPABILITY_NOT_FOUND');
		approved.imports[0].line = 2;
		assert.throws(() => createCapabilitySnapshot(def, approved, read));
		approved.imports[0].line = 1;
		approved.imports[0].from = '../api.ts';
		const requests = [];
		assert.throws(() => createCapabilitySnapshot(def, approved, name => {
			requests.push(name);
			return Buffer.from('not-a-file');
		}));
		assert.deepEqual(requests, []);
	});

	it('任一证据文件、调用方、实现或声明变化都使快照失效，还原后可复用', () => {
		fixture();
		assert.equal(run(project, dir).impact.state, 'matched');
		for (const name of [service, controller, item.rules, item.evidence, item.verify]) {
			const file = path.join(dir, name);
			const prior = fs.readFileSync(file);
			fs.appendFileSync(file, 'fixture-secret');
			assert.deepEqual(run(project, dir).impact, { state: 'stale' });
			fs.writeFileSync(file, prior);
		}
		assert.equal(run(project, dir).impact.state, 'matched');
		write(manifest, [{ ...item, entries: ['GET /changed'] }]);
		assert.deepEqual(run(project, dir).impact, { state: 'stale' });
	});

	it('缺失与越界时保留可查声明、拒绝沿链接取证，不执行被引用文件', () => {
		fixture();
		const file = path.join(dir, controller);
		fs.unlinkSync(file);
		assert.deepEqual(run(project, dir).impact, { state: 'unavailable' });
		fs.symlinkSync(path.join(root, controller), file);
		assert.deepEqual(run(project, dir).impact, { state: 'unavailable' });
		fs.unlinkSync(path.join(dir, snapshot));
		fs.symlinkSync(path.join(root, snapshot), path.join(dir, snapshot));
		assert.deepEqual(run(project, dir).impact, { state: 'invalid' });
	});

	it('错误版本、伪造关系、嵌套载荷和原始报告均不能变成可见证据', () => {
		fixture();
		const original = JSON.parse(fs.readFileSync(path.join(dir, snapshot)));
		const row = original.items[0];
		const extra = { privatePrompt: 'fixture-secret', registration: 'registered' };
		write(snapshot, { ...original, items: [{ ...row, ...extra }] });
		assert.equal(run(project, dir).impact.state, 'matched');
		for (const bad of [
			{ version: 8 }, { items: [row, row] }, { items: [{ ...row, knowledge: [extra] }] },
			{ items: [{ ...row, imports: [{ ...row.imports[0], from: '../service.ts' }] }] },
			{ items: [{ ...row, knowledge: [{ ...row.knowledge[0], title: 'fixture-secret' }] }] }
		]) {
			write(snapshot, { ...original, ...bad });
			const { impact, view } = run(project, dir);
			assert.ok(['invalid', 'stale', 'unavailable'].includes(impact.state));
			assert.equal(impact.knowledge, undefined);
			assert.equal(view.bindings[0].registration, 'unknown');
		}
	});
});
