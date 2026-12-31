// 只复核固定提交因 Knex 类型变化未执行的三组。原始对照和失败结果独立保留。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { candidateArchive } = require('../../../scripts/compat/candidate-archive');
const { checkWeb, read } = require('../../../scripts/compat/projects');
const { environment } = require('../../../scripts/compat/verify');
const { prepare, projects, run } = require('../../../scripts/field/prepare');
const probe = require('../../../scripts/field/probe');
const { groups } = require('../../../scripts/field/checks');

async function replay() {
	const [file, repo] = process.argv.slice(2);
	assert.ok(file && repo && process.argv.length === 4, 'Expected archive and Resume Studio directory');
	const candidate = candidateArchive(file);
	const cache = process.env.npm_config_cache || path.join(os.homedir(), '.npm');
	const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-db-replay-')));
	try {
		const record = { revision: projects.resume.revision };
		await assert.rejects(prepare(path.resolve(repo), 'resume', temp, candidate, cache, record),
			/^Error: build:modules failed$/);
		assert.equal(record.integrity, candidate.integrity);
		const log = fs.readFileSync(path.join(temp, 'app-build:modules.log'), 'utf8');
		const diagnostics = log.split('\n').filter(line => line.includes('error TS'));
		assert.equal(diagnostics.length, 7);
		assert.ok(diagnostics.every(line => line.startsWith('app/modules/resume/resume.service.ts(')));
		record.errors = diagnostics.map(line => line.match(/TS\d+/)[0]);
		const app = path.join(temp, 'app');
		const source = path.join(app, 'app/modules/resume/resume.service.ts');
		const output = path.join(app, 'dist/modules/resume/resume.service.js');
		const js = fs.readFileSync(output);
		let ts = fs.readFileSync(source, 'utf8');
		for (const [old, current] of [
			['andWhere: (...args: unknown[]) => T', "andWhere: { (column: string, value: string): T; (column: string, operator: 'like', value: string): T }"],
			['where: (...args: unknown[]) => unknown', "where: (column: string, operator: 'like', value: string) => unknown"]
		]) {
			assert.equal(ts.split(old).length, 2);
			ts = ts.replace(old, current);
		}
		fs.writeFileSync(source, ts);
		// 去掉失败构建的输出，防止直接复用。
		fs.rmSync(path.join(app, 'dist'), { recursive: true });
		const retry = path.join(temp, 'retry');
		fs.mkdirSync(retry);
		const env = environment(retry, cache);
		await run(app, env, 'typed', 'npm', ['run', 'build:modules']);
		assert.deepEqual(fs.readFileSync(output), js);
		record.sameJavaScript = true;
		await run(app, env, 'production', 'npm', ['run', 'build:prod']);
		record.templates = checkWeb(app);
		assert.equal(record.templates, 5);
		record.additionalGroups = {};
		for (const group of groups.filter(g => g !== '2.2')) {
			const work = path.join(temp, group);
			probe.prepare('resume', group, app, work);
			await run(work, { ...env, _ENV: 'local' }, 'probe', process.execPath,
				[require.resolve('../../../scripts/field/probe'), 'resume', group]);
			record.additionalGroups[group] = read(path.join(work, 'result.json'));
		}
		console.log(JSON.stringify(record, null, 2));
	} finally {
		fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
	}
}

replay().catch(error => {
	console.error(error.message);
	process.exitCode = 1;
});
