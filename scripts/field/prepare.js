const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { git, read, target, checkWeb } = require('../compat/projects');
const { runCommand, diagnostics, environment } = require('../compat/verify');

const projects = {
	resume: {
		revision: 'f55bd6f1d481145f1dbfe13bf086a385d3963da1',
		paths: ['build.js', 'model'],
		scripts: ['build:modules', 'build:prod'],
	},
	radar: {
		revision: 'eebbf7bb834533a5643f90cb2bebc95bd15784a6',
		paths: ['config', 'lib', 'public', 'scripts', 'test', 'update.mjs'],
		scripts: ['build', 'test'],
	},
};

// 只读取受审查的提交，不复制工作树、本机配置、缓存或业务数据目录。
function exportSource(repo, project, dest) {
	const { revision, paths } = projects[project];
	const selection = [revision, '--', 'package.json', 'package-lock.json', 'tsconfig.json', 'app', ...paths];
	const files = git(repo, 'ls-tree', '-rz', ...selection).split('\0').filter(Boolean);
	if (!files.length || files.some(line => !/^100(644|755) blob /.test(line) ||
		/(^|\/)(\.env(\..*)?|\.npmrc|config\.local\.js|node_modules|\.git|\.elpis)(\/|$)/.test(line.split('\t')[1]))) {
		throw new Error('Unexpected source tree');
	}
	git(repo, 'archive', '--format=tar', '--output=' + dest, ...selection);
}

async function run(dir, env, stage, bin, args) {
	const log = path.join(path.dirname(dir), path.basename(dir) + '-' + stage + '.log');
	const result = await runCommand(bin, args, { cwd: dir, env, log, timeout: 360000 });
	if (result.code !== 0 || result.timedOut) throw new Error(stage + (result.timedOut ? ' timeout' : ' failed'));
	return log;
}

async function prepare(repo, project, temp, candidate, cache, record) {
	const dir = path.join(temp, 'app');
	fs.mkdirSync(dir);
	const env = environment(temp, cache);
	const archive = path.join(temp, 'source.tar');
	const start = Date.now();
	exportSource(repo, project, archive);
	await run(dir, env, 'extract', 'tar', ['-xf', archive]);
	const pkg = path.join(dir, 'package.json');
	const lock = path.join(dir, 'package-lock.json');
	const manifest = read(pkg);
	const pinned = read(lock).packages['node_modules/' + target];
	assert.equal(pinned.version, '2.2.0');
	assert.ok(pinned.integrity);
	if (candidate) {
		assert.notEqual(pinned.integrity, candidate.integrity);
		fs.copyFileSync(candidate.file, path.join(temp, 'candidate.tgz'));
		manifest.dependencies[target] = 'file:../candidate.tgz';
		fs.writeFileSync(pkg, JSON.stringify(manifest));
	}
	await run(dir, env, 'install', 'npm', [candidate ? 'install' : 'ci', '--include=dev', '--offline', '--ignore-scripts']);
	const installed = path.join(dir, 'node_modules', target);
	assert.equal(fs.realpathSync(installed), installed);
	const actual = read(lock).packages['node_modules/' + target];
	assert.equal(actual.integrity, candidate ? candidate.integrity : pinned.integrity);
	const installedPackage = read(path.join(installed, 'package.json'));
	assert.equal(installedPackage.name, target);
	assert.equal(installedPackage.version, actual.version);
	if (candidate?.version) assert.equal(actual.version, candidate.version);
	record.integrity = actual.integrity;
	record.setupMs = Date.now() - start;
	for (const script of projects[project].scripts) {
		const begin = Date.now();
		const log = await run(dir, env, script, 'npm', ['run', script]);
		record[script] = { ms: Date.now() - begin };
		if (script === 'build:prod') record.templates = checkWeb(dir);
		if (script === 'test') {
			const { counts } = diagnostics(fs.readFileSync(log, 'utf8'));
			record.tests = counts;
			assert.ok(counts.tests > 0 && counts.pass === counts.tests && counts.fail === 0 &&
				counts.cancelled === 0 && counts.skipped === 0 && counts.todo === 0);
		}
	}
	if (!manifest.scripts.test) record.tests = null;
	return { dir, env };
}

module.exports = { prepare, projects, run };
