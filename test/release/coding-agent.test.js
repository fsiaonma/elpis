const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const pkg = require('../../package.json');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

describe('Part 9 · 编程助手', () => {
	it('CA-02 随包提供有来源的开发入口和离线指南', () => {
		for (const file of ['DEVELOPMENT.md', ...['quick-start', 'crud', 'assistant', 'first-agent', 'capability-reference'].map(n => 'docs/guide/' + n + '.md')]) {
			assert.ok(pkg.files.includes(file), file);
			assert.ok(read(file).length);
		}
		const entry = read('DEVELOPMENT.md');
		for (const marker of [pkg.name, pkg.repository.url.slice(4, -4), 'package-lock.json', 'MANIFEST_NOT_FOUND', 'aiRuntime']) {
			assert.ok(entry.includes(marker), marker);
		}
	});
	it('CA-03 独立开发 Skill 无运行时注册，带明确触发条件', () => {
		const file = 'skills/elpis-dev/SKILL.md';
		assert.ok(pkg.files.includes(file));
		const skill = read(file);
		assert.match(skill, /^---\nname: elpis-dev\ndescription: .*Elpis.*\n---/);
		for (const term of ['@fsiaonma/elpis', 'DEVELOPMENT.md', 'AGENTS.md', '--strict', 'ai.access']) assert.ok(skill.includes(term), term);
	});
	describe('CA-04 至 CA-06 · 从安装目录创建独立应用', () => {
		let cwd;
		beforeEach(() => { cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-starter-')); });
		afterEach(() => fs.rmSync(cwd, { recursive: true, force: true }));
		const run = (...args) => spawnSync(process.execPath, [path.join(root, 'starter/start.cjs'), ...args], { cwd, encoding: 'utf8' });
		it('预览不写入，拒绝覆盖、路径穿越和链接', () => {
			for (const name of ['../child', 'a/b', '.', '-a', 'A']) assert.notEqual(run('web', name, '--write').status, 0);
			assert.equal(run('web', 'demo').status, 0);
			assert.deepEqual(fs.readdirSync(cwd), []);
			fs.writeFileSync(path.join(cwd, 'AGENTS.md'), 'keep');
			fs.symlinkSync('.', path.join(cwd, 'demo'));
			assert.notEqual(run('web', 'demo', '--write').status, 0);
			assert.deepEqual(fs.readdirSync(cwd).sort(), ['AGENTS.md', 'demo']);
			assert.equal(fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8'), 'keep');
		});
		for (const [mode, id] of [['web', 'hello.read'], ['agent', 'stock.read']]) {
			it(mode + ' 生成可接手的应用，拒绝重复，核对规则和验证入口', function() {
				this.timeout(8000);
				const made = run(mode, 'demo', '--write');
				assert.equal(made.status, 0, made.stderr);
				const dir = path.join(cwd, 'demo');
				const file = name => fs.readFileSync(path.join(dir, name), 'utf8');
				const instruction = file('AGENTS.md');
				assert.match(instruction, /--strict/);
				assert.ok(instruction.includes(id));
				const meta = JSON.parse(file('package.json'));
				assert.equal(meta.dependencies[pkg.name], pkg.version);
				assert.ok(meta.scripts['verify:' + id]);
				const [def] = JSON.parse(file('elpis.capabilities.json'));
				assert.equal(def.id, id);
				assert.ok(file(def.rules.split('#')[0]) && file(def.verify));
				assert.equal(fs.existsSync(path.join(dir, 'node_modules')), false);
				assert.notEqual(run(mode, 'demo', '--write').status, 0);
				assert.equal(file('AGENTS.md'), instruction);
				const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'dist/cli.js'), 'capability', ...args], { cwd: dir, encoding: 'utf8' });
				const check = cli('verify', id);
				assert.equal(check.status, 0, check.stdout);
				assert.equal(JSON.parse(check.stdout).acceptance, 'not-run');
				const snapshot = cli('snapshot');
				assert.equal(snapshot.status, 0, snapshot.stdout);
				fs.writeFileSync(path.join(dir, 'elpis.impact.json'), snapshot.stdout);
				assert.equal(cli('impact', id, '--strict').status, 0);
				const target = path.parse(def.implementation.split('#')[0]).name;
				fs.writeFileSync(path.join(dir, def.analysis.sources[0], 'report.js'), `require('./${target}')`);
				assert.equal(JSON.parse(cli('impact', id, '--strict').stdout).impact.state, 'stale');
				// Rebuilding a snapshot does not cover an entry outside the declared scope.
				def.entries = [...(def.entries || []), 'check.js'];
				fs.writeFileSync(path.join(dir, 'elpis.capabilities.json'), JSON.stringify([def]));
				fs.writeFileSync(path.join(dir, 'elpis.impact.json'), cli('snapshot').stdout);
				const incomplete = JSON.parse(cli('impact', id, '--strict').stdout);
				assert.equal(incomplete.coverage.scan.uncoveredEntries, 1);
				assert.equal(incomplete.impact.state, 'unavailable');
			});
		}
	});
});

it('CA-12 两种语言首页和 README 都能找到同一条需求和版本边界', () => {
	for (const [home, readme, prompt] of [
		['docs/index.html', 'README.zh-CN.md', '请使用 Elpis 帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。'],
		['docs/en/home/index.html', 'README.md', 'Use Elpis to build an employee directory with create, read, update and delete operations, departments and access control.'],
	]) {
		const html = read(home);
		const section = html.match(/<section class="wrap coding-prompt">([\s\S]*?)<\/section>/)?.[1];
		assert.ok(section && section.includes(prompt) && section.includes('data-clip'));
		assert.ok(section.includes('guide/quick-start.md') && section.includes('3.0.0'));
		assert.ok(read(readme).includes(prompt) && read(readme).includes('./DEVELOPMENT.md'));
	}
});
