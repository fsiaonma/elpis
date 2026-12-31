// Explicit, trusted, local app inputs. Installation, synthetic configuration and writes stay in disposable copies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { environment } = require('../../../../scripts/compat/verify');
const { read, snapshot, checkWeb, target } = require('../../../../scripts/compat/projects');
const { candidateArchive } = require('../../../../scripts/compat/candidate-archive');
const { run } = require('../../../../scripts/field/prepare');
const { archive } = require('../v3-20-results.json');

async function main(repos, live) {
	assert.equal(repos.length, 2, 'verify.cjs <trusted demo repo> <trusted sandbox repo>');
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ep21-')));
	try {
		const env = environment(tmp, process.env.npm_config_cache || path.join(os.homedir(), '.npm'));
		for (const [index, name] of ['demo', 'sandbox'].entries()) {
			const dir = path.join(tmp, name);
			snapshot(fs.realpathSync(repos[index]), dir);
			const pkg = path.join(dir, 'package.json');
			assert.equal(read(pkg).name, 'elpis-' + name);
			assert.equal(read(pkg).dependencies[target], 'file:vendor/' + archive.filename);
			assert.equal(candidateArchive(path.join(dir, 'vendor', archive.filename)).integrity, archive.integrity);
			const lock = path.join(dir, 'package-lock.json');
			const bytes = fs.readFileSync(lock);
			assert.equal(read(lock).packages['node_modules/' + target].integrity, archive.integrity);
			await run(dir, env, 'install', 'npm', ['ci', '--engine-strict', '--offline', '--ignore-scripts']);
			assert.deepEqual(fs.readFileSync(lock), bytes);
			const installed = path.join(dir, 'node_modules', target);
			assert.equal(fs.realpathSync(createRequire(pkg).resolve(target)), path.join(installed, 'index.js'));
			assert.equal(read(path.join(installed, 'package.json')).version, archive.version);
			if (name === 'demo') {
				await run(dir, env, 'modules', 'npm', ['run', 'build:modules']);
				await run(dir, env, 'web', 'npm', ['run', 'build:prod']);
				assert.equal(checkWeb(dir), 5);
				fs.copyFileSync(require.resolve('../../../../scripts/verify-database'), path.join(dir, 'verify-database.js'));
			} else await run(dir, env, 'build', 'npm', ['run', 'build']);
		}
		if (live) return await live(tmp, env);
		const sandbox = path.join(tmp, 'sandbox');
		try {
			if (process.platform === 'darwin') env.PATH += ':/Applications/Docker.app/Contents/Resources/bin';
			await run(sandbox, env, 'beta', process.execPath, [require.resolve('./control.cjs')]);
		} catch (error) {
			for (const file of ['sandbox-beta.log', 'demo-beta.log']) {
				const log = path.join(tmp, file);
				if (fs.existsSync(log)) console.error(fs.readFileSync(log, 'utf8').split('\n')
					.filter(s => /^CHECK [a-z0-9-]+( [A-Z_0-9]+)?$/.test(s)).slice(-4));
			}
			throw error;
		}
		console.log(JSON.stringify({ node: process.version, integrity: archive.integrity, templates: 5,
			demo: read(path.join(tmp, 'demo.json')), sandbox: read(path.join(tmp, 'sandbox.json')) }));
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}

module.exports = { main };
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
