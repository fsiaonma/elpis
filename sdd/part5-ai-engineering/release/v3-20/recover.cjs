// 2.2.0 → 候选 → 分别恢复旧基线与带新增写入的候选。只接受已登记的本地包。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { execFileSync } = require('node:child_process');
const { candidateArchive } = require('../../../../scripts/compat/candidate-archive');
const { target, read } = require('../../../../scripts/compat/projects');
const { environment } = require('../../../../scripts/compat/verify');
const { hash, inventory, restore } = require('./backup.cjs');
const previous = require('../v3-19-results.json');

function drill(tmp, candidate) {
	const env = { ...environment(tmp, process.env.npm_config_cache || path.join(os.homedir(), '.npm')),
		_ENV: 'local', PORT: '0', IP: '127.0.0.1' };
	const run = (cwd, bin, args) => execFileSync(bin, args, {
		cwd, env, stdio: ['ignore', 'pipe', 'inherit'], timeout: 180000
	});
	const npm = (cwd, ...args) => run(cwd, 'npm', [...args, '--omit=dev', '--offline', '--ignore-scripts']);
	const old = { version: '2.2.0', integrity: previous.upgrade['from2.2'].original };
	function verify(dir, pkg) {
		const root = path.join(dir, 'node_modules', target);
		const local = createRequire(path.join(dir, 'package.json'));
		const item = read(path.join(dir, 'package-lock.json')).packages['node_modules/' + target];
		assert.equal(item.integrity, pkg.integrity);
		assert.equal(item.version, pkg.version);
		assert.equal(fs.realpathSync(local.resolve(target)), path.join(root, 'index.js'));
		assert.equal(read(path.join(root, 'package.json')).version, pkg.version);
	}
	const start = path.join(tmp, 'start');
	const next = path.join(tmp, 'next');
	const before = path.join(tmp, 'before');
	const after = path.join(tmp, 'after');
	fs.copyFileSync(candidate.file, path.join(tmp, 'candidate.tgz'));
	for (const dir of ['config', 'dist/jobs', 'dist/agents']) fs.mkdirSync(path.join(start, dir), { recursive: true });
	const write = (name, text) => fs.writeFileSync(path.join(start, name), text);
	write('package.json', JSON.stringify({ name: 'elpis-offline-drill', private: true }));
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
	for (const file of ['replay.cjs', '../../../../test/ai/_signed.js']) {
		fs.copyFileSync(path.join(__dirname, file), path.join(start, path.basename(file)));
	}
	const traces = dir => path.join(dir, '.elpis/trace');
	const records = dir => fs.readdirSync(traces(dir)).sort().map(name => {
		const file = path.join(traces(dir), name);
		const trace = read(file);
		assert.equal(name, trace.runId + '.json');
		return [name, hash(fs.readFileSync(file)), trace.output, Boolean(trace.owner)];
	});
	function freeze(src, dest) {
		// 子进程已退出，依赖目录另存，恢复时仅按锁重装。
		fs.renameSync(path.join(src, 'node_modules'), src + '-deps');
		const files = inventory(src);
		restore(src, dest, files);
		return files;
	}

	npm(start, 'install', '--save-exact', target + '@2.2.0');
	verify(start, old);
	run(start, process.execPath, ['replay.cjs', 'before']);
	const original = freeze(start, before);
	const baseline = records(before);
	assert.equal(baseline.length, 1);
	assert.deepEqual(baseline[0].slice(2), ['before', false]);
	const legacy = path.basename(baseline[0][0], '.json');

	restore(before, next, original);
	npm(next, 'install', '--save-exact', '../candidate.tgz');
	verify(next, candidate);
	run(next, process.execPath, ['replay.cjs', 'before|candidate', legacy, 'scoped']);
	const updated = freeze(next, after);
	const retained = records(after);
	assert.equal(retained.length, 3);
	assert.deepEqual(retained.find(row => row[0] === baseline[0][0]), baseline[0]);
	assert.deepEqual(retained.filter(row => row[3]).map(row => row[2]), ['scoped']);
	assert.ok(retained.some(row => row[2] === 'before|candidate'));

	function recover(name, src, files, version, expected, ...args) {
		const dest = path.join(tmp, name);
		restore(src, dest, files);
		npm(dest, 'ci');
		verify(dest, version);
		const retained = records(src);
		assert.deepEqual(records(dest), retained);
		run(dest, process.execPath, ['replay.cjs', expected, ...args]);
		const current = records(dest);
		for (const row of retained) assert.deepEqual(current.find(item => item[0] === row[0]), row);
		assert.equal(current.length, retained.length + (args.length ? 2 : 1));
		assert.ok(current.some(row => row[2] === expected));
		return { version: version.version, trusted: expected, scoped: args[1], traces: current.length };
	}
	const rollback = recover('rollback', before, original, old, 'before|restored');
	const forward = recover('forward', after, updated, candidate, 'before|candidate|forward', legacy, 'scoped|continued');
	assert.deepEqual(inventory(before), original);
	assert.deepEqual(inventory(after), updated);
	const summary = list => ({ files: list.filter(row => row.length === 3).length, sha256: hash(JSON.stringify(list)) });
	return { node: process.version, integrity: candidate.integrity, original: summary(original), updated: summary(updated),
		legacyHttpCode: 40401, retainedTraces: retained.length, rollback, forward };
}

module.exports = { drill };

if (require.main === module) {
	const candidate = candidateArchive(process.argv[2]);
	assert.equal(candidate.integrity, previous.archive.integrity);
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ep20-')));
	try {
		console.log(JSON.stringify(drill(tmp, candidate)));
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}
