const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { publish } = require('../../sdd/part5-ai-engineering/release/v3-23-npm-results.json');

const root = path.resolve(__dirname, '../..');
const guide = fs.readFileSync(path.join(root, 'docs/guide/quick-start.md'), 'utf8');
const entry = 'app/pages/project-list/entry.project-list.js';

describe('DX-08 快速开始验收', () => {
	let dir;
	beforeEach(() => { dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-guide-'))); });
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

	it('从指南提取应用，保留 npm 清单，缺页对照只省略入口', () => {
		const { parseGuide, writeApp } = require('../../scripts/quick-start/guide');
		const example = parseGuide(guide.replace('Hello, ${name}', 'Hi, ${name}'));
		const manifest = { name: 'my-app', dependencies: { [publish.name]: publish.version }, scripts: { test: 'old' } };
		for (const missing of [true, false]) {
			const app = path.join(dir, String(missing));
			for (const sub of ['app/modules/hello', 'app/pages/project-list']) fs.mkdirSync(path.join(app, sub), { recursive: true });
			fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify(manifest));
			writeApp(app, example, missing);
			const { scripts, ...rest } = JSON.parse(fs.readFileSync(path.join(app, 'package.json')));
			assert.deepEqual(rest, { name: manifest.name, dependencies: manifest.dependencies });
			assert.equal(scripts['build:modules'], 'tsc -p tsconfig.json');
			assert.equal(scripts.test, undefined);
			assert.equal(fs.existsSync(path.join(app, entry)), !missing);
			assert.ok(fs.existsSync(path.join(app, 'app/pages/project-list/project-list.vue')));
			assert.match(fs.readFileSync(path.join(app, 'app/modules/hello/hello.controller.ts'), 'utf8'), /Hi, /);
		}
	});

	it('拒绝缺文件、路径替换、重复文件和未经核对的命令', () => {
		const { parseGuide } = require('../../scripts/quick-start/guide');
		for (const bad of [
			guide.replace('`' + entry + '`', '缺失'),
			guide.replace('`server.js`', '`../server.js`'),
			guide + '\n`build.js`\n\n```js\nextra\n```\n',
			guide.replace('npm install --save-exact @fsiaonma/elpis@3.0.0', 'npm install --save-exact file:../elpis'),
			guide.replace('npm init -y', 'npm init -y && echo extra'),
			guide.replace('npm run build:dev', 'npm run build:prod'),
		]) assert.throws(() => parseGuide(bad));
	});

	it('安装目录、版本、锁内官方归档和完整性须同时匹配', () => {
		const { checkPackage } = require('../../scripts/quick-start/guide');
		const { name, version, tarball: resolved, integrity } = publish;
		const key = 'node_modules/' + name;
		const installed = path.join(dir, key);
		fs.mkdirSync(installed, { recursive: true });
		const write = (file, data) => fs.writeFileSync(path.join(dir, file), JSON.stringify(data));
		write('package.json', { dependencies: { [name]: version } });
		write(key + '/package.json', { name, version });
		const lock = change => write('package-lock.json', { packages: { [key]: { version, resolved, integrity, ...change } } });
		for (const bad of [{ version: '2.2.0' }, { resolved: 'file:local.tgz' }, { integrity: 'other' }, { link: true }]) {
			lock(bad);
			assert.throws(() => checkPackage(dir));
		}
		lock({});
		checkPackage(dir);
		write(key + '/package.json', { name, version: '2.2.0' });
		assert.throws(() => checkPackage(dir));
		write(key + '/package.json', { name, version });
		fs.renameSync(installed, path.join(dir, 'other'));
		fs.symlinkSync(path.join(dir, 'other'), installed, 'junction');
		assert.throws(() => checkPackage(dir));
	});

	it('首页只接受 200，区分缺模板和其他错误', () => {
		const { checkPage } = require('../../scripts/quick-start/browser');
		checkPage(200, '<html></html>');
		assert.throws(() => checkPage(500, 'Page template not found: dist/entry.project-list.tpl'),
			/\/view\/project-list.*500.*entry\.project-list\.tpl/);
		assert.throws(() => checkPage(500, 'other error'), error => !error.message.includes('entry.project-list.tpl'));
		assert.throws(() => checkPage(302, 'redirect'));
	});

	it('HTTP 200 不能代替业务成功，错误问候和错误拒绝都不通过', () => {
		const { checkReply } = require('../../scripts/quick-start/browser');
		const ok = { success: true, data: { text: 'Hello, Mina' } };
		const denied = { success: false, code: 445 };
		assert.equal(checkReply('Mina', ok, true), 'Hello, Mina');
		assert.equal(checkReply('Mina', denied, false), '请求失败（445），请重试');
		assert.throws(() => checkReply('Elpis', ok, true));
		assert.throws(() => checkReply('Mina', denied, true));
		assert.throws(() => checkReply('Mina', ok, false));
		assert.throws(() => checkReply('Mina', { success: false, code: 50000 }, false));
	});

	it('独立入口拒绝未知参数，不把联网实测混入 npm test', () => {
		const { scripts } = require('../../package.json');
		assert.equal(scripts['verify:quick-start'], 'node scripts/quick-start');
		assert.doesNotMatch(scripts.test, /verify:quick-start/);
		const result = spawnSync(process.execPath, [path.join(root, 'scripts/quick-start'), '--unknown'],
			{ env: { PATH: '', TMPDIR: dir }, encoding: 'utf8', timeout: 3000 });
		assert.equal(result.status, 2);
		assert.match(result.stderr, /--missing-page/);
		assert.deepEqual(fs.readdirSync(dir), []);
	});

	it('临时目录不能位于仓库内或通过链接指回仓库', () => {
		const { tempRoot } = require('../../scripts/quick-start/commands');
		const link = path.join(dir, 'link');
		fs.symlinkSync(path.join(root, 'test'), link, 'junction');
		assert.throws(() => tempRoot(root), /TMPDIR.*仓库外/);
		assert.throws(() => tempRoot(link), /TMPDIR.*仓库外/);
		assert.equal(tempRoot(path.dirname(root)), fs.realpathSync(path.dirname(root)));
	});
});

it('DX-23 PR 检查拒绝把意外成功、端口失败或未清理当作缺页', () => {
	const workflow = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
	assert.match(workflow, /\n  pull_request:/);
	const actions = [...workflow.matchAll(/^\s*- uses: (actions\/[\w-]+)@(\S+)/gm)];
	assert.deepEqual(actions.map(m => m[1]).sort(), ['actions/checkout', 'actions/checkout', 'actions/setup-node', 'actions/setup-node']);
	for (const [, action, ref] of actions) assert.match(ref, /^[a-f0-9]{40}$/, action);
	assert.equal(workflow.match(/persist-credentials: false/g)?.length, 2);
	assert.doesNotMatch(workflow, /pull_request_target|secrets\.|: write|npm publish|continue-on-error/);
	for (const command of ['npm ci', 'npm run build', 'npm test', 'npm run lint', 'npm run docs:build',
		'git diff --exit-code -- docs', 'npm run verify:content', 'npm run verify:quick-start\n']) {
		assert.ok(workflow.includes(command), command);
	}
	const script = workflow.match(/run: \|\n((?:          .+\n)+)/g).find(s => s.includes('--missing-page')).slice(7);
	const missing = '/view/project-list HTTP 500 缺少 entry.project-list.tpl';
	const cleanup = '已清理临时目录 5.0s';
	for (const [code, log, ok] of [
		[1, cleanup + '\n' + missing, true], [0, cleanup + '\n' + missing, false],
		[1, missing, false], [1, cleanup + '\nEADDRINUSE', false], [2, cleanup + '\n' + missing, false],
	]) {
		const run = spawnSync('bash', ['-ec', 'npm() { echo "$OUTPUT" >&2; return "$STATUS"; }\n' + script],
			{ env: { ...process.env, RUNNER_TEMP: os.tmpdir(), OUTPUT: log, STATUS: String(code) } });
		assert.equal(run.status === 0, ok, log);
	}
});
