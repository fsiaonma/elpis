const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { loadCapabilityDefinition, queryCapability } = require('@fsiaonma/elpis/nest');

const root = path.resolve(__dirname, '../..');
const manifest = 'elpis.capabilities.json';
const stock = {
	id: 'stock.read', purpose: '查询库存', contract: 'sku → count', entries: ['GET /stock'],
	implementation: 'src/service.js#read', rules: 'rules.md', evidence: 'result.md', verify: 'test.js'
};
const present = { implementation: 'present', rules: 'present', evidence: 'present', verify: 'present' };

function run(cwd, args, exit = 0) {
	const result = spawnSync(process.execPath, [path.join(root, 'dist/cli.js'), ...args], {
		cwd, encoding: 'utf8', timeout: 5000, env: { PRIVATE_VALUE: 'fixture-secret' }
	});
	assert.ifError(result.error);
	assert.equal(result.status, exit, result.stderr + result.stdout);
	assert.equal(result.stderr, '');
	assert.doesNotMatch(result.stdout, /fixture-secret|PRIVATE_VALUE|privatePrompt|fake-agent|child_process/);
	assert.equal(result.stdout.trim().split('\n').length, 1);
	const value = JSON.parse(result.stdout);
	assert.equal(value.version, 1);
	return value;
}

describe('V3-03 CLI', function() {
	this.timeout(15000);
	let dir;
	const write = value => fs.writeFileSync(path.join(dir, manifest), JSON.stringify(value));
	const show = (id = stock.id, code) => run(dir, ['capability', 'show', id], code);
	const verify = (code) => run(dir, ['capability', 'verify', stock.id], code);

	beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-cli-')); });
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

	it('DX-13 仅在交互终端解释范围和恢复，保持管道 JSON、状态和隐私', () => {
		const check = (args, exit, hint) => {
			const baseline = run(dir, ['capability', ...args], exit);
			const tty = spawnSync(process.execPath, ['-e', [
				"for (const stream of [process.stdout, process.stderr]) Object.defineProperty(stream, 'isTTY', { value: true });",
				'require(process.argv[1]);'
			].join('\n'), path.join(root, 'dist/cli.js'), 'capability', ...args], { cwd: dir, encoding: 'utf8', timeout: 5000 });
			assert.equal(tty.status, exit);
			const interactive = JSON.parse(tty.stdout);
			// 两个进程的重扫耗时允许不同。
			if (args.includes('--strict')) {
				assert.equal(typeof interactive.coverage.elapsedMs, 'number');
				baseline.coverage.elapsedMs = interactive.coverage.elapsedMs;
			}
			assert.equal(tty.stdout, JSON.stringify(baseline) + '\n');
			assert.match(tty.stderr, hint);
			assert.doesNotMatch(tty.stderr, /private-|fixture-secret/);
		};
		check(['list'], 1, /elpis\.capabilities\.json/);
		write([{ id: stock.id, purpose: 'private-name' }]);
		check(['show', stock.id], 1, /contract.*implementation/);
		check(['show', 'private-query'], 1, /capability list/);
		fs.cpSync(path.join(root, 'examples/stock'), dir, { recursive: true });
		const save = () => fs.writeFileSync(path.join(dir, 'elpis.impact.json'),
			JSON.stringify(run(dir, ['capability', 'snapshot'])));
		check(['verify', stock.id], 0, /not-run/);
		check(['impact', stock.id], 0, /snapshot/);
		save();
		fs.writeFileSync(path.join(dir, 'src/new.js'), "require('./stock');");
		check(['impact', stock.id], 0, /--strict/);
		check(['impact', stock.id, '--strict'], 3, /snapshot.*--check/);
		check(['snapshot', '--check'], 3, /snapshot.*--check/);
		save();
		check(['impact', stock.id, '--strict'], 0, /coverage/);
		const [definition] = JSON.parse(fs.readFileSync(path.join(dir, manifest)));
		write([{ ...definition, entries: ['private-file.js'] }]);
		save();
		check(['impact', stock.id, '--strict'], 3, /uncoveredEntries/);
		fs.unlinkSync(path.join(dir, 'check.js'));
		check(['verify', stock.id], 3, /verify.*missing/);
	});

	it('V3-06A 只复制 CLI 与能力目录即可离线查询，不需要 Nest、Agent 或源码解析器', () => {
		write([stock]);
		fs.copyFileSync(path.join(root, 'dist/cli.js'), path.join(dir, 'cli.js'));
		fs.cpSync(path.join(root, 'dist/capability'), path.join(dir, 'capability'), { recursive: true });
		const offline = (...args) => JSON.parse(execFileSync(process.execPath,
			['--no-global-search-paths', 'cli.js', 'capability', ...args], { cwd: dir, env: {} }));
		assert.deepEqual(offline('show', stock.id), show());
		assert.deepEqual(offline('impact', stock.id).impact, { state: 'absent' });
	});

	it('未接入的目录可以阅读帮助，错误用法退出 2，不能传入自定义路径或执行选项', () => {
		const help = run(dir, ['--help']);
		assert.equal(help.manifest, manifest);
		assert.deepEqual(help.commands, [
			'capability list', 'capability show <id>', 'capability verify <id>', 'capability impact <id-or-task>',
			'capability snapshot [--check]'
		]);
		for (const args of [
			['capability', 'show'], ['capability', 'list', '../config.js'],
			['capability', 'verify', stock.id, '--run'], ['execute', stock.id]
		]) assert.equal(run(dir, args, 2).error, 'USAGE');
		assert.equal(show(stock.id, 1).error, 'MANIFEST_NOT_FOUND');
	});

	it('全新进程按帮助发现仓库中的项目查询，核对程序视图、证据、规则和独立验证命令', () => {
		const help = run(root, ['--help']);
		const listed = run(root, help.commands[0].split(' '));
		const { id } = listed.capabilities.find(item => item.purpose.includes('项目摘要'));
		const { view } = run(root, ['capability', 'show', id]);
		const definition = loadCapabilityDefinition(id);
		assert.deepEqual(view, queryCapability(id, [definition]));
		assert.equal(view.id, 'project.query');
		assert.deepEqual(view.bindings[0], {
			skill: 'project-query', agents: null, registration: 'unknown', sources: { agents: null, registration: null }
		});
		assert.deepEqual(view.gaps, ['authorization', 'execution', 'acceptance']);
		assert.match(fs.readFileSync(path.join(root, view.rules), 'utf8'), /projectQuery.canRead/);
		assert.match(fs.readFileSync(path.join(root, view.evidence), 'utf8'), /stepsSucceeded/);
		const report = run(root, ['capability', 'verify', id]);
		assert.deepEqual(report.checks, present);
		assert.equal(report.scope, 'files');
		assert.equal(report.acceptance, 'not-run');
		assert.deepEqual(report.command, ['npm', 'run', 'verify:project.query']);
	});

	it('普通应用只需公开声明。通过检查不会加载代码、执行脚本或输出其正文', () => {
		write([{ ...stock, privatePrompt: 'fixture-secret' }]);
		fs.mkdirSync(path.join(dir, 'src'));
		const tripwire = "require('fs').writeFileSync('executed','fixture-secret')";
		for (const file of ['src/service.js', 'test.js', 'index.js', 'rules.md', 'result.md']) {
			fs.writeFileSync(path.join(dir, file), tripwire);
		}
		fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
			main: 'index.js', scripts: { 'verify:stock.read': 'node test.js && echo fixture-secret' }
		}));
		assert.deepEqual(run(dir, ['capability', 'list']).capabilities, [{ id: stock.id, purpose: stock.purpose }]);
		assert.deepEqual(show().view.bindings, []);
		const report = verify();
		assert.deepEqual(report.checks, present);
		assert.deepEqual(report.command, ['npm', 'run', 'verify:stock.read']);
		assert.equal(report.acceptance, 'not-run');
		assert.equal(fs.existsSync(path.join(dir, 'executed')), false);
	});

	it('忽略伪造装配、执行、命令和验收字段，详情不暴露其他声明', () => {
		write([{ ...stock, skills: ['lookup'], agents: ['fake-agent'], source: 'runtime',
			bindings: [{ registration: 'registered' }], acceptance: 'passed', gaps: [], command: 'fixture-secret'
		}, { ...stock, id: 'other', purpose: 'fixture-secret' }]);
		const { view } = show();
		assert.equal(view.source, 'application');
		assert.equal(view.bindings[0].registration, 'unknown');
		assert.equal(view.bindings[0].agents, null);
		assert.ok(view.gaps.includes('execution'));
		assert.equal(view.acceptance, undefined);
		assert.equal(verify(3).command, null);
	});

	it('失效与缺省的依据分别报告，保留其余检查且不把目录当作用例', () => {
		write([{ ...stock, evidence: undefined, verify: 'test' }]);
		fs.mkdirSync(path.join(dir, 'test'));
		fs.writeFileSync(path.join(dir, 'rules.md'), 'fixture-secret');
		const report = verify(3);
		assert.equal(report.error, 'INCOMPLETE_REFERENCES');
		assert.equal(report.acceptance, 'not-run');
		assert.deepEqual(report.checks, {
			implementation: 'missing', rules: 'present', evidence: 'undeclared', verify: 'missing'
		});
		assert.equal(report.command, null);
	});

	it('文件系统无法检查的引用保留未知状态，不误报为文件缺失', () => {
		write([{ ...stock, rules: 'x'.repeat(4096) }]);
		const report = verify(3);
		assert.equal(report.checks.rules, 'unknown');
		assert.equal(report.checks.verify, 'missing');
	});

	it('断开的用例不推荐脚本。恢复文件后只发现当前项目的脚本，链接或异常配置不作依据', () => {
		write([stock]);
		const pkg = path.join(dir, 'package.json');
		fs.writeFileSync(pkg, JSON.stringify({ scripts: { 'verify:stock.read': 'echo fixture-secret' } }));
		fs.mkdirSync(path.join(dir, 'src'));
		for (const name of ['src/service.js', 'rules.md', 'result.md']) fs.writeFileSync(path.join(dir, name), '');
		assert.equal(verify(3).command, null);
		fs.writeFileSync(path.join(dir, 'test.js'), '');
		assert.deepEqual(verify().command, ['npm', 'run', 'verify:stock.read']);
		fs.renameSync(pkg, path.join(dir, 'linked.json'));
		fs.symlinkSync('linked.json', pkg);
		assert.equal(verify().command, null);
		fs.unlinkSync(pkg);
		fs.writeFileSync(pkg, '{fixture-secret');
		assert.equal(verify().command, null);
	});

	it('绝对路径、目录穿越、Windows 路径和符号链接均不能用来检查项目外文件', () => {
		fs.symlinkSync(root, path.join(dir, 'outside'), 'dir');
		write([{ ...stock, implementation: '../outside', rules: __filename, evidence: 'C:\\app\\report', verify: 'outside/package.json' }]);
		assert.deepEqual(Object.values(verify(3).checks), Array(4).fill('unsafe'));
		fs.symlinkSync(path.join(root, 'package.json'), path.join(dir, 'test.js'));
		write([stock]);
		assert.equal(verify(3).checks.verify, 'unsafe');
		fs.unlinkSync(path.join(dir, manifest));
		fs.symlinkSync(path.join(root, manifest), path.join(dir, manifest));
		assert.equal(show(stock.id, 1).error, 'INVALID_MANIFEST');
	});

	it('未知、重复、损坏声明和非法 JSON 只返回固定错误，保持大小写精确匹配', () => {
		write([stock]);
		assert.equal(show('Stock.read', 1).error, 'CAPABILITY_NOT_FOUND');
		write([stock, stock]);
		assert.equal(show(stock.id, 1).error, 'DUPLICATE_CAPABILITY_ID');
		assert.equal(run(dir, ['capability', 'list'], 1).error, 'DUPLICATE_CAPABILITY_ID');
		for (const field of ['rules', 'evidence', 'verify']) {
			const broken = { ...stock, [field]: { privatePrompt: 'fixture-secret' } };
			write([broken]);
			assert.equal(show(stock.id, 1).error, 'INVALID_CAPABILITY');
			assert.throws(() => queryCapability(stock.id, [broken]), { code: 'INVALID_CAPABILITY' });
		}
		write({ privatePrompt: 'fixture-secret' });
		assert.equal(show(stock.id, 1).error, 'INVALID_MANIFEST');
		fs.writeFileSync(path.join(dir, manifest), '{fixture-secret');
		assert.equal(show(stock.id, 1).error, 'INVALID_MANIFEST');
	});
});
