// 在独立进程测量已审查的本地包。依赖须先装好。不读取同级仓库或真实应用。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function measure(root, mode, setting) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-runtime-'));
	const cwd = process.cwd();
	let app;
	try {
		process.chdir(dir);
		Object.assign(process.env, { _ENV: 'local', IP: '127.0.0.1', PORT: '0' });
		fs.mkdirSync('config');
		for (const env of ['default', 'local']) fs.writeFileSync('config/config.' + env + '.js', 'module.exports = {};');
		if (mode === 'job') {
			fs.mkdirSync('dist/jobs', { recursive: true });
			fs.writeFileSync('dist/jobs/probe.job.js', "module.exports = { name: 'probe', run: ctx => ctx.input() };");
		}
		const options = setting === 'off' ? { aiRuntime: false } : {};
		const started = performance.now();
		const api = require(root);
		const imported = performance.now();
		let ready, rssMiB;
		function capture() {
			ready = performance.now();
			rssMiB = Math.round(process.memoryUsage().rss / 1048576);
		}
		if (mode === 'job') {
			await api.jobStart('probe', { bootstrap: options, input: capture });
		} else {
			app = await api.serverStart(options);
			capture();
		}
		const files = Object.keys(require.cache).map(file => file.split(path.sep).join('/'));
		const directories = fs.existsSync('.elpis') ? fs.readdirSync('.elpis').sort() : [];
		return {
			importMs: Math.round(imported - started), readyMs: Math.round(ready - started),
			rssMiB,
			modules: files.length,
			langchain: files.filter(file => file.includes('/node_modules/@langchain/')).length,
			openai: files.filter(file => file.includes('/node_modules/openai/')).length,
			aiModule: files.some(file => file.endsWith('/dist/ai/ai.module.js')),
			directories,
		};
	} finally {
		if (app) await app.close();
		process.chdir(cwd);
		fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
	}
}

function compare(current, previous, count = '5') {
	assert.ok(current, 'Specify a trusted local package directory');
	const rounds = Number(count);
	assert.ok(Number.isInteger(rounds) && rounds > 0 && rounds <= 19 && rounds % 2 === 1);
	const cases = ['job', 'server'].flatMap(mode => [
		...(previous ? [{ mode, version: 'previous', setting: 'default', root: previous }] : []),
		...['default', 'off'].map(setting => ({ mode, version: 'current', setting, root: current })),
	]).map(item => ({ ...item, samples: [] }));
	for (let round = 0; round < rounds; round++) {
		for (const item of round % 2 ? [...cases].reverse() : cases) {
			const text = execFileSync(process.execPath, [__filename, '--probe', path.resolve(item.root), item.mode, item.setting],
				{ encoding: 'utf8', timeout: 20000 });
			item.samples.push(JSON.parse(text.split('PROBE ').at(-1)));
		}
	}
	return cases.map(({ mode, version, setting, samples }) => {
		const { modules, langchain, openai, aiModule, directories } = samples[0];
		for (const row of samples) {
			assert.deepEqual([row.modules, row.langchain, row.openai, row.aiModule, row.directories],
				[modules, langchain, openai, aiModule, directories]);
		}
		const median = key => samples.map(row => row[key]).sort((a, b) => a - b)[Math.floor(rounds / 2)];
		return { mode, version, setting, modules, langchain, openai, aiModule, directories,
			median: { importMs: median('importMs'), readyMs: median('readyMs'), rssMiB: median('rssMiB') },
			samples: samples.map(({ importMs, readyMs, rssMiB }) => [importMs, readyMs, rssMiB]) };
	});
}

if (process.argv[2] === '--probe') {
	measure(...process.argv.slice(3)).then(result => console.log('PROBE ' + JSON.stringify(result)));
} else {
	console.log(JSON.stringify({ node: process.version, platform: process.platform, arch: process.arch,
		rows: compare(...process.argv.slice(2)) }, null, 2));
}
