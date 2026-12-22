const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { discover, select, snapshot, checkWeb, missingTests } = require('../../scripts/compat/projects');
const { verify, verdict, runCommand, diagnostics } = require('../../scripts/compat/verify');
const { render } = require('../../scripts/compat');

const name = '@fsiaonma/elpis';
const write = (dir, file, value) => {
	const dest = path.join(dir, file);
	fs.mkdirSync(path.dirname(dest), { recursive: true });
	fs.writeFileSync(dest, typeof value === 'string' ? value : JSON.stringify(value));
};

describe('T07 多项目升级兼容性', function() {
	this.timeout(30000);
	let root, project, pkg;
	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'compat-test-'));
		project = path.join(root, 'business');
		fs.mkdirSync(project);
		execFileSync('git', ['init', '-q'], { cwd: project });
		pkg = { name: 'client', version: '1.0.0', dependencies: { [name]: 'file:../elpis' },
			scripts: { 'build:modules': 'node build.js', 'build:prod': 'node web.js', 'test:lab': 'node test.js', dev: 'never' } };
		write(project, 'package.json', pkg);
		write(project, 'package-lock.json', { lockfileVersion: 3, packages: {
			'': pkg, '../elpis': { name, version: '1.0.0' }, ['node_modules/' + name]: { link: true, resolved: '../elpis' }
		} });
	});
	afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

	it('按同级根清单发现依赖，区分链接与版本，默认只读且不运行脚本', () => {
		write(root, 'elpis/package.json', { name, version: '1.0.0' });
		write(project, 'fixtures/demo/package.json', pkg);
		fs.symlinkSync(project, path.join(root, 'alias'));
		fs.mkdirSync(path.join(project, 'node_modules/@fsiaonma'), { recursive: true });
		fs.symlinkSync(path.join(root, 'elpis'), path.join(project, 'node_modules', name));
		const list = discover(root);
		assert.deepEqual(list.map(p => p.name), ['business']);
		assert.equal(list[0].linked, true);
		assert.equal(list[0].installed, '1.0.0');
		assert.equal(list[0].locked, 'link');
		assert.deepEqual(list[0].build, ['build:modules', 'build:prod']);
		assert.deepEqual(list[0].tests, ['test:lab']);
		assert.deepEqual(select(list, []), []);
		assert.deepEqual(select(list, ['--all']), list);
		assert.deepEqual(select(list, ['--project', 'business']), list);
		assert.throws(() => select(list, ['--project', '../business']));
		assert.throws(() => select(list, ['--all', '--project', 'business']));
		assert.throws(() => select([], ['--all']));
	});

	it('保留未提交源码，排除本地配置、旧产物、数据和链接，包括被替换为链接的父目录', () => {
		write(project, 'app/replaced/secret.js', 'old');
		write(project, 'app/deleted.js', 'gone');
		write(project, 'app/code.js', 'old');
		execFileSync('git', ['add', 'app'], { cwd: project });
		fs.unlinkSync(path.join(project, 'app/deleted.js'));
		fs.renameSync(path.join(project, 'app/replaced'), path.join(root, 'external'));
		fs.symlinkSync(path.join(root, 'external'), path.join(project, 'app/replaced'));
		write(project, 'app/code.js', 'new');
		write(project, 'scripts/new.test.js', 'test');
		const excluded = ['config/config.local.js', '.env.production', '.npmrc', 'dist/output.js',
			'app/public/dist/entry.tpl', 'node_modules/a/index.js', '.elpis/memory/a', 'data/local.json'];
		for (const file of excluded) write(project, file, 'private');
		const dest = path.join(root, 'snapshot');
		snapshot(project, dest);
		assert.equal(fs.readFileSync(path.join(dest, 'app/code.js'), 'utf8'), 'new');
		assert.ok(fs.existsSync(path.join(dest, 'scripts/new.test.js')));
		for (const file of [...excluded, '.git', 'app/deleted.js', 'app/replaced']) {
			assert.ok(!fs.existsSync(path.join(dest, file)), file);
		}
	});

	it('聚合构建只运行一次，识别现有专项测试，过滤开发和发布命令', () => {
		pkg.scripts = { ...pkg.scripts, build: 'node build.js', test: 'node test.js',
			'mcp:test': 'node mcp.js', 'test:watch': 'never', 'publish:mcp': 'never' };
		write(project, 'package.json', pkg);
		const [p] = discover(root);
		assert.deepEqual(p.build, ['build']);
		assert.deepEqual(p.tests, ['test', 'mcp:test']);
	});

	it('保留入库的测试样本文件，不复制真实环境配置', () => {
		write(project, 'fixtures/sample/.env.example', 'EXAMPLE=');
		write(project, 'fixtures/sample/.env', 'private');
		execFileSync('git', ['add', 'fixtures'], { cwd: project });
		const dest = path.join(root, 'snapshot');
		snapshot(project, dest);
		assert.ok(fs.existsSync(path.join(dest, 'fixtures/sample/.env.example')));
		assert.ok(!fs.existsSync(path.join(dest, 'fixtures/sample/.env')));
	});

	it('发现生产 tsconfig 漏编的 Node 测试，不把仅运行脚本用例当作全覆盖', () => {
		const command = 'node --test "dist/**/*.test.js" "scripts/**/*.test.js"';
		write(project, 'app/a/foo.test.ts', 'test');
		write(project, 'app/a/bar.test.ts', 'test');
		write(project, 'dist/a/foo.test.js', 'test');
		write(project, 'scripts/one.test.js', 'test');
		assert.deepEqual(missingTests(project, command), ['app/a/bar.test.ts']);
		assert.deepEqual(missingTests(project, 'node scripts/custom.js'), []);
		write(project, 'dist/a/bar.test.js', 'test');
		assert.deepEqual(missingTests(project, command), []);
	});

	it('前端即使退出码为 0 也必须产生模板及非空入口脚本', () => {
		const dir = 'app/public/dist/';
		assert.throws(() => checkWeb(project));
		write(project, dir + 'entry.demo.tpl', '<script type="module" src="/dist/prod/js/entry.demo-123.js"></script>');
		assert.throws(() => checkWeb(project));
		write(project, dir + 'prod/js/entry.demo-123.js', 'export default 1');
		assert.equal(checkWeb(project), 1);
	});

	it('实际离线试装同版本的不同归档，构建及测试只写临时副本，不继承密钥或执行安装钩子', async () => {
		const source = path.join(root, 'elpis');
		write(source, 'package.json', { name, version: '1.0.0', scripts: { postinstall: 'exit 42' } });
		write(source, 'index.js', 'module.exports = { version: "new", frontendBuild() {}, serverStart() {}, jobStart: async () => "ready" };');
		write(source, 'nest.js', 'module.exports = { LangGraphOrchestratorService: class {}, ToolRegistryService: class {} };');
		const cache = path.join(root, 'cache');
		const [info] = JSON.parse(execFileSync('npm', ['pack', '--offline', '--json', '--cache', cache], { cwd: source }));
		const candidate = { file: path.join(source, info.filename), version: info.version, integrity: info.integrity };
		write(source, 'index.js', 'throw Error("source link loaded")');
		fs.mkdirSync(path.join(project, 'node_modules/@fsiaonma'), { recursive: true });
		fs.symlinkSync(source, path.join(project, 'node_modules', name));
		pkg.scripts = { build: 'node build.js', test: 'node test.js', postinstall: 'exit 43' };
		write(project, 'package.json', pkg);
		write(project, 'build.js', 'require("node:fs").writeFileSync("sentinel",require("@fsiaonma/elpis").version)');
		write(project, 'test.js', 'if (process.env.COMPAT_FAKE_KEY || require("node:fs").readFileSync("sentinel","utf8")!=="new") process.exit(2)');
		const before = fs.readFileSync(path.join(project, 'package-lock.json'));
		const [p] = discover(root);
		const opts = { out: path.join(root, 'report'), cache, timeout: 15000 };
		fs.mkdirSync(opts.out);
		process.env.COMPAT_FAKE_KEY = 'fixture';
		try {
			const result = await verify(p, candidate, opts);
			const failed = result.steps.find(s => s.log);
			assert.equal(result.status, 'pass', failed ? fs.readFileSync(path.join(opts.out, failed.log), 'utf8') : JSON.stringify(result));
			assert.ok(result.steps.find(s => s.name === 'test' && s.status === 'pass'));
			const wrong = await verify(p, { ...candidate, integrity: 'sha512-wrong' }, opts);
			assert.equal(wrong.status, 'fail');
			assert.ok(!wrong.steps.some(s => s.name === 'build' && s.status === 'pass'));
		} finally {
			delete process.env.COMPAT_FAKE_KEY;
		}
		assert.deepEqual(fs.readFileSync(path.join(project, 'package-lock.json')), before);
		assert.deepEqual(JSON.parse(fs.readFileSync(path.join(project, 'package.json'))), pkg);
		assert.equal(fs.realpathSync(path.join(project, 'node_modules', name)), fs.realpathSync(source));
		assert.ok(!fs.existsSync(path.join(project, 'sentinel')));
	});

	it('子进程超时后终止，后续命令仍可用', async () => {
		const log = path.join(root, 'timeout.log');
		const options = { cwd: root, env: {}, log, timeout: 150 };
		const result = await runCommand(process.execPath, ['-e', 'setInterval(()=>{},1000)'], options);
		assert.equal(result.timedOut, true);
		const next = await runCommand(process.execPath, ['-e', 'process.exit(0)'], { ...options, timeout: 5000 });
		assert.equal(next.code, 0);
	});

	it('一个项目的锁文件损坏时报告失败，仍能验证下一个项目并以非零值退出', () => {
		const framework = path.join(root, 'elpis');
		fs.cpSync(path.resolve(__dirname, '../../scripts/compat'), path.join(framework, 'scripts/compat'), { recursive: true });
		execFileSync('git', ['init', '-q'], { cwd: framework });
		execFileSync('git', ['-c', 'user.name=fixture', '-c', 'user.email=test@example.com',
			'-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-qm', 'fixture'], { cwd: framework });
		write(framework, 'package.json', { name, version: '1.0.0', files: ['index.js', 'nest.js'] });
		write(framework, 'index.js', 'module.exports = { frontendBuild() {}, serverStart() {}, jobStart: async () => "ready" };');
		write(framework, 'nest.js', 'module.exports = { LangGraphOrchestratorService: class {}, ToolRegistryService: class {} };');
		pkg.scripts = { build: 'node -v' };
		write(project, 'package.json', pkg);
		const bad = path.join(root, 'bad');
		fs.mkdirSync(bad);
		execFileSync('git', ['init', '-q'], { cwd: bad });
		write(bad, 'package.json', pkg);
		write(bad, 'package-lock.json', '{');
		const result = require('node:child_process').spawnSync(process.execPath, ['scripts/compat', '--all'], {
			cwd: framework, env: { ...process.env, npm_config_cache: path.join(root, 'cache') }, encoding: 'utf8'
		});
		assert.equal(result.status, 1);
		const output = path.join(framework, 'outputs/compat');
		assert.ok(fs.existsSync(output), result.stderr);
		const report = path.join(output, fs.readdirSync(output)[0]);
		const { results } = JSON.parse(fs.readFileSync(path.join(report, 'report.json')));
		assert.deepEqual(results.map(r => [r.name, r.status]), [['bad', 'fail'], ['business', 'pass']]);
		assert.match(fs.readFileSync(path.join(report, 'report.md'), 'utf8'), /无测试脚本/);
	});

	it('区分升级失败、基线同阶段失败、无独立基线，报告不隐藏未执行测试', () => {
		const failure = { status: 'fail', steps: [{ name: 'build', status: 'fail' }] };
		const success = { status: 'pass', steps: [{ name: 'test', status: 'skip', reason: '无测试脚本' }] };
		assert.equal(verdict(failure, success), 'regression');
		assert.equal(verdict(failure, failure), 'both-failed');
		assert.equal(verdict(failure), 'unconfirmed');
		const md = render({ version: '1.0.0', integrity: 'sha512-id', results: [
			{ name: 'demo', ...success, verdict: 'pass' },
			{ name: 'bad', ...failure, verdict: 'unconfirmed' }
		] });
		assert.match(md, /无测试脚本/);
		assert.match(md, /bad/);
		assert.match(md, /build/);
	});

	it('对照原锁文件时比较失败用例名称和 TS 诊断，同样的失败数量不能证明用例相同', () => {
		const result = (title, code, index) => ({ status: 'fail', steps: [
			{ name: 'compile-tests', status: 'fail', ...diagnostics('app/a.test.ts(1,1): error TS' + code + ': example') },
			{ name: 'test', status: 'fail', ...diagnostics('not ok ' + index + ' - ' + title + '\n# tests 2\n# pass 1\n# fail 1\n# skipped 0') }
		] });
		const baseline = result('first', 2339, 1);
		assert.equal(verdict(result('first', 2339, 2), baseline), 'same-failures');
		assert.equal(verdict(result('new failure', 2339, 1), baseline), 'both-failed');
		assert.equal(verdict(result('first', 2345, 1), baseline), 'both-failed');
		assert.equal(baseline.steps[0].errors, 1);
		assert.equal(baseline.steps[1].counts.fail, 1);
	});
});
