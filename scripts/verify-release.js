// 对明确指定的受信本地归档复验。只在临时消费端安装，要求本机已有 npm 缓存。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { candidateArchive } = require('./compat/candidate-archive');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { environment } = require('./compat/verify');
const { read, target } = require('./compat/projects');
const { version } = require('../package.json');

function verify(tmp, { file: archive, integrity }) {
	const env = { ...environment(tmp, process.env.npm_config_cache || path.join(os.homedir(), '.npm')), _ENV: 'local' };
	const run = (cwd, cmd, args) => execFileSync(cmd, args, {
		cwd, env, timeout: 180000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
	});
	const npm = (dir, ...args) => run(dir, 'npm', [...args, '--offline', '--no-fund', '--no-audit', '--ignore-scripts']);
	const node = (dir, ...args) => run(dir, process.execPath, args);
	const create = name => {
		const dir = path.join(tmp, name);
		fs.mkdirSync(dir);
		fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, private: true }));
		return dir;
	};
	const installed = dir => path.join(dir, 'node_modules', target);
	const bin = dir => path.join(dir, 'node_modules/.bin/elpis');
	function checkInstall(dir, expected) {
		const item = read(path.join(dir, 'package-lock.json')).packages['node_modules/' + target];
		assert.equal(fs.realpathSync(installed(dir)), installed(dir));
		const pkg = read(path.join(installed(dir), 'package.json'));
		assert.equal(pkg.name, target);
		assert.equal(pkg.version, expected);
		assert.equal(item.version, expected);
		if (expected === version) assert.equal(item.integrity, integrity);
		return item.integrity;
	}

	const dev = create('tooling');
	npm(dev, 'install', '--save-dev', archive);
	checkInstall(dev, version);
	assert.ok(JSON.parse(run(dev, bin(dev), ['--help'])).commands.includes('capability list'));
	npm(dev, 'ci', '--omit=dev');
	assert.ok(!fs.existsSync(installed(dev)) && !fs.existsSync(bin(dev)));
	console.log('Developer CLI installed and omitted in production');

	const app = create('upgrade');
	const write = (file, content) => {
		fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
		fs.writeFileSync(path.join(app, file), content);
	};
	// 三次从同一个历史会话续写。每次重新启动 Node，避免命中上次的模块缓存。
	write('config/config.default.js', `
		class Echo {
			async chat(messages) {
				return { role: 'assistant', content: messages.filter(m => m.role === 'user').map(m => m.content).join('|') };
			}
		}
		module.exports = { ai: { llm: { default: 'local', models: { local: { use: Echo } } },
			store: { memory: { path: './history', maxTurns: 12 } } } };
	`);
	write('config/config.local.js', 'module.exports = {};');
	write('dist/agents/echo.agent.js', "module.exports = { name: 'echo', prompt: 'echo', skills: [], tools: [] };");
	write('dist/jobs/replay.job.js', `
		const { LangGraphOrchestratorService } = require('@fsiaonma/elpis/nest');
		module.exports = { name: 'replay', run: ctx => ctx.get(LangGraphOrchestratorService).run('echo', ctx.input, 'old') };
	`);
	const probe = expected => {
		node(app, '-e', `
			const assert = require('node:assert/strict');
			const { jobStart, runAssertions } = require('@fsiaonma/elpis');
			const old = { steps: [{ type: 'plan', action: { name: 'read' } }], output: 'ok' };
			assert.ok(runAssertions(old, { stepsContain: ['read'] }).pass);
			jobStart('replay', { input: process.argv[1].split('|').at(-1) })
				.then(result => assert.equal(result.output, process.argv[1]))
				.catch(error => { console.error(error); process.exitCode = 1; });
		`, expected);
		assert.equal(read(path.join(app, 'history/old.json')).messages.at(-1).content, expected);
		return JSON.parse(node(app, '-e', `
			const all = {};
			for (const entry of ['@fsiaonma/elpis', '@fsiaonma/elpis/nest']) {
				all[entry] = Object.fromEntries(Object.entries(require(entry)).map(([key, value]) => [key, typeof value]));
			}
			console.log(JSON.stringify(all));
		`));
	};
	npm(app, 'install', '--save-exact', target + '@2.2.0');
	const original = checkInstall(app, '2.2.0');
	const saved = ['package.json', 'package-lock.json'].map(name => [name, fs.readFileSync(path.join(app, name))]);
	const legacy = probe('before');
	npm(app, 'install', '--omit=dev', archive);
	checkInstall(app, version);
	const candidate = probe('before|candidate');
	for (const [entry, api] of Object.entries(legacy)) {
		for (const [name, type] of Object.entries(api)) assert.equal(candidate[entry][name], type, name);
		console.log(entry, Object.keys(api).length, '->', Object.keys(candidate[entry]).length);
	}
	const sample = path.join(app, 'sample');
	assert.ok(!fs.existsSync(path.join(installed(app), 'examples')));
	// The example is a separate consumer of the installed framework.
	fs.cpSync(path.join(__dirname, '../examples/stock'), sample, { recursive: true });
	const cli = (...args) => JSON.parse(run(sample, bin(app), ['capability', ...args]));
	assert.equal(cli('verify', 'stock.read').acceptance, 'not-run');
	fs.writeFileSync(path.join(sample, 'elpis.impact.json'), JSON.stringify(cli('snapshot')));
	assert.equal(cli('snapshot', '--check').state, 'matched');
	assert.equal(cli('impact', 'stock.read').impact.state, 'matched');
	const strict = cli('impact', 'stock.read', '--strict');
	assert.equal(strict.coverage.rescan, 'completed');
	assert.equal(strict.impact.state, 'matched');
	assert.match(node(sample, 'check.js'), /stock.read OK/);
	const log = node(sample, 'agent.js');
	for (const evidence of ['binding matched', 'trace saved', 'failed -> succeeded', 'answer-mismatch -> passed (fixed)']) {
		assert.ok(log.includes('stock.read ' + evidence), evidence);
	}
	console.log('Candidate', version, integrity);

	for (const [file, buffer] of saved) write(file, buffer);
	npm(app, 'ci', '--omit=dev');
	assert.equal(checkInstall(app, '2.2.0'), original);
	assert.ok(!fs.existsSync(bin(app)));
	assert.deepEqual(probe('before|candidate|restored'), legacy);
	console.log('Restored 2.2.0', original, 'and continued the same thread');
}

const [archive, ...extra] = process.argv.slice(2);
let candidate;
try {
	if (!extra.length) candidate = candidateArchive(archive);
} catch (error) { console.error(error.message); }
if (!candidate) {
	console.error('npm run verify:release -- <local-candidate.tgz>');
	process.exitCode = 2;
} else {
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-release-')));
	try {
		verify(tmp, candidate);
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}
