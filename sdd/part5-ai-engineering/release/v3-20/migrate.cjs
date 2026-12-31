// 仅复验明确指定且已审核的本地工作区。构建、应用补丁和反向检查都限定在临时目录。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { environment, diagnostics } = require('../../../../scripts/compat/verify');
const { target, snapshot, git, read, checkWeb } = require('../../../../scripts/compat/projects');
const { candidateArchive } = require('../../../../scripts/compat/candidate-archive');
const { run, projects } = require('../../../../scripts/field/prepare');
const { inventory, restore, hash } = require('./backup.cjs');
const previous = require('../v3-19-results.json');
const cases = {
	resume: [projects.resume.revision, 'app/modules/resume/resume.service.ts', 'resume-filter-types.patch'],
	sandbox: ['f9f4520d022b63baf2ebb96d79a0440ff9b39979', 'test/bootstrap.js', 'sandbox-version.patch']
};

async function migration(tmp, candidate, name, repo) {
	const [revision, source, patch] = cases[name];
	assert.equal(git(repo, 'rev-parse', 'HEAD').trim(), revision);
	const env = environment(tmp, process.env.npm_config_cache || path.join(os.homedir(), '.npm'));
	env.GIT_CEILING_DIRECTORIES = tmp;
	const saved = path.join(tmp, 'saved');
	const app = path.join(tmp, 'app');
	snapshot(repo, saved);
	const manifest = inventory(saved);
	restore(saved, app, manifest);
	const result = { name, revision, snapshot: hash(JSON.stringify(manifest)), integrity: candidate.integrity };
	const pkg = path.join(app, 'package.json');
	const lock = path.join(app, 'package-lock.json');
	const original = read(lock).packages['node_modules/' + target];
	assert.equal(original.version, '2.2.0');
	assert.equal(original.integrity, previous.upgrade['from2.2'].original);
	const config = read(pkg);
	assert.equal(config.dependencies[target], '2.2.0');
	fs.copyFileSync(candidate.file, path.join(tmp, 'candidate.tgz'));
	config.dependencies[target] = 'file:../candidate.tgz';
	fs.writeFileSync(pkg, JSON.stringify(config));
	const command = (stage, ...args) => run(app, env, stage, 'npm', args);
	const apply = (...args) => run(app, env, 'patch', 'git', ['apply', ...args, path.join(__dirname, patch)]);
	await apply('--check');
	await apply();
	result.sourceHashes = [saved, app].map(root => hash(fs.readFileSync(path.join(root, source))));
	assert.notEqual(...result.sourceHashes);
	await command('lock', 'install', '--package-lock-only', '--include=dev', '--offline', '--ignore-scripts');

	async function verify(dir, expected, stage) {
		const before = fs.readFileSync(path.join(dir, 'package-lock.json'));
		await run(dir, env, stage, 'npm', ['ci', '--include=dev', '--offline', '--ignore-scripts']);
		const local = createRequire(path.join(dir, 'package.json'));
		assert.deepEqual(fs.readFileSync(path.join(dir, 'package-lock.json')), before);
		const actual = JSON.parse(before).packages['node_modules/' + target];
		assert.equal(actual.integrity, expected.integrity);
		assert.equal(actual.version, expected.version);
		const installed = path.join(dir, 'node_modules', target);
		assert.equal(fs.realpathSync(local.resolve(target)), path.join(installed, 'index.js'));
		assert.equal(read(path.join(installed, 'package.json')).version, expected.version);
	}
	await verify(app, candidate, 'candidate');
	result.lock = hash(fs.readFileSync(lock));
	if (name === 'resume') {
		for (const script of projects.resume.scripts) await command(script, 'run', script);
		result.templates = checkWeb(app);
		assert.equal(result.templates, 5);
		for (const file of ['../../../../scripts/verify-database.js', '../../../../test/ai/_signed.js', 'auth.cjs']) {
			fs.copyFileSync(path.join(__dirname, file), path.join(app, path.basename(file)));
		}
		try {
			await run(app, env, 'identity', process.execPath, ['auth.cjs']);
		} catch (error) {
			const log = fs.readFileSync(path.join(tmp, 'app-identity.log'), 'utf8');
			console.error(log.match(/auth\.cjs:\d+:\d+|ERR_[A-Z_]+|ER_[A-Z_]+|\b\w+Error\b/g));
			throw error;
		}
		result.identity = read(path.join(app, 'auth-result.json'));
	} else {
		await command('build', 'run', 'build');
		const log = await command('test', 'test');
		const { counts } = diagnostics(fs.readFileSync(log, 'utf8'));
		assert.deepEqual([counts.tests, counts.pass, counts.fail, counts.skipped, counts.cancelled, counts.todo],
			[102, 96, 0, 6, 0, 0]);
		result.tests = counts;
	}
	await apply('-R', '--check');
	await apply('-R');
	const rollback = path.join(tmp, 'rollback');
	restore(saved, rollback, manifest);
	fs.copyFileSync(path.join(app, source), path.join(rollback, source));
	assert.deepEqual(inventory(rollback), manifest);
	await verify(rollback, original, 'original');
	for (const script of name === 'resume' ? projects.resume.scripts : ['build']) {
		await run(rollback, env, script, 'npm', ['run', script]);
	}
	if (name === 'resume') {
		assert.equal(checkWeb(rollback), result.templates);
		const service = 'dist/modules/resume/resume.service.js';
		const digest = dir => hash(fs.readFileSync(path.join(dir, service)));
		result.serviceJs = digest(app);
		assert.equal(result.serviceJs, digest(rollback));
	}
	result.restored = { version: original.version, lock: hash(fs.readFileSync(path.join(rollback, 'package-lock.json'))) };
	return result;
}

async function main() {
	const [file, name, repo, ...extra] = process.argv.slice(2);
	assert.ok(Object.hasOwn(cases, name) && repo && !extra.length, 'migrate.cjs <archive> resume|sandbox <trusted repo>');
	const candidate = candidateArchive(file);
	assert.equal(candidate.integrity, previous.archive.integrity);
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ep20-')));
	try {
		console.log(JSON.stringify(await migration(tmp, candidate, name, fs.realpathSync(repo))));
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}

main().catch(error => { console.error(error); process.exitCode = 1; });
