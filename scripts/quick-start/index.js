// 仅在明确调用时联网安装，执行受信指南中的应用代码及 npm scripts。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { environment } = require('../compat/verify');
const { read } = require('../compat/projects');
const { parseGuide, writeApp, checkPackage } = require('./guide');
const { tempRoot, checkPorts, commands } = require('./commands');
const { exercise } = require('./browser');

const start = Date.now();
const elapsed = () => ((Date.now() - start) / 1000).toFixed(1) + 's';

async function install(app, guide, run, missingPage) {
	fs.mkdirSync(app);
	console.log(process.version, process.platform, process.arch, app, missingPage ? '缺页对照' : '完整验收');
	for (const command of guide.setup) await run(command);
	checkPackage(app);
	const lock = read(path.join(app, 'package-lock.json')).packages;
	const elpis = lock['node_modules/@fsiaonma/elpis'];
	console.log('@fsiaonma/elpis', elpis.version, elpis.resolved, elpis.integrity);
	for (const name of ['typescript', '@types/node', '@types/express', 'nodemon']) {
		console.log(name, lock['node_modules/' + name].version);
	}
	for (const bin of ['tsc', 'nodemon']) {
		const modules = path.join(app, 'node_modules');
		assert.ok(fs.realpathSync(path.join(modules, '.bin', bin)).startsWith(modules + path.sep), bin);
	}
	console.log('安装完成', elapsed());
	writeApp(app, guide, missingPage);
}

async function checkModes(app, guide, browser, { run, stop }) {
	for (const mode of ['dev', 'prod']) {
		await checkPorts();
		if (mode === 'dev') {
			await run(guide.dev[0], 'http://127.0.0.1:9002');
		} else {
			// 去掉上一轮编译结果，避免生产模式借用开发产物。
			for (const dir of ['dist', 'app/public/dist']) fs.rmSync(path.join(app, dir), { recursive: true });
			await run('npm run build:prod');
		}
		await run(mode === 'dev' ? guide.dev[1] : 'npm run prod', 'Server runnin on port: 8080');
		assert.ok(fs.existsSync(path.join(app, 'dist/modules/hello/hello.module.js')), '缺少编译后的 HelloModule');
		for (const width of [1366, 390]) await exercise(browser, mode, width);
		await stop();
		console.log(mode, '完成', elapsed());
	}
}

async function verify(missingPage) {
	const guide = parseGuide(fs.readFileSync(path.join(__dirname, '../../docs/guide/quick-start.md'), 'utf8'));
	const base = tempRoot(os.tmpdir());
	const { chromium } = require('playwright-core');
	await checkPorts();
	const tmp = fs.mkdtempSync(path.join(base, 'elpis-quick-start-'));
	const app = path.join(tmp, 'my-app');
	const controller = new AbortController();
	const interrupt = signal => controller.abort(new Error('收到 ' + signal));
	const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
	for (const signal of signals) process.on(signal, interrupt);
	try {
		const env = {
			...environment(tmp, process.env.npm_config_cache || path.join(os.homedir(), '.npm')),
			IP: '127.0.0.1', npm_config_registry: 'https://registry.npmjs.org/',
			npm_config_offline: 'false', npm_config_ignore_scripts: 'false',
		};
		const runner = commands(app, env, controller.signal);
		try {
			await install(app, guide, runner.run, missingPage);
			const executablePath = process.env.CHROME_PATH;
			const browser = await chromium.launch({
				...(executablePath ? { executablePath } : { channel: 'chrome' }),
				env, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
			});
			console.log('Chrome', browser.version());
			controller.signal.addEventListener('abort', () => browser.close().catch(() => {}));
			await checkModes(app, guide, browser, runner).finally(() => browser.close());
		} finally {
			await runner.stop();
		}
	} finally {
		for (const signal of signals) process.off(signal, interrupt);
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
		console.log('已清理临时目录', elapsed());
		controller.signal.throwIfAborted();
	}
	console.log('快速开始验收通过');
}

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--missing-page')) {
	console.error('npm run verify:quick-start [-- --missing-page]');
	process.exitCode = 2;
} else {
	verify(args.length === 1).catch(error => {
		console.error(error.message);
		process.exitCode = 1;
	});
}
