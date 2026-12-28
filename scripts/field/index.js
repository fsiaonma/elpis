// 显式本地实验。无参数时不探测项目，正常安装、构建和单元测试均不执行本命令。
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { environment } = require('../compat/verify');
const { read } = require('../compat/projects');
const { prepare, projects, run } = require('./prepare');
const probe = require('./probe');
const { groups, verdict } = require('./checks');
const { takeArchive } = require('../compat/candidate-archive');

function pack(tmp, cache) {
	const options = { cwd: path.resolve(__dirname, '../..'), env: environment(tmp, cache),
		timeout: 360000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024 };
	execFileSync('npm', ['run', 'build'], options);
	const output = execFileSync('npm', ['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', tmp], options);
	const [{ filename, integrity }] = JSON.parse(output);
	if (!integrity) throw new Error('Missing package integrity');
	return { file: path.join(tmp, filename), integrity };
}

async function trial(repo, project, tmp, cache, candidate, report) {
	const name = candidate ? 'candidate' : 'locked';
	const temp = path.join(tmp, project + '-' + name);
	fs.mkdirSync(temp);
	const build = { project, name, revision: projects[project].revision };
	report.builds.push(build);
	let source;
	try {
		source = await prepare(repo, project, temp, candidate, cache, build);
		build.pass = true;
	} catch (error) {
		build.pass = false;
		build.stage = /^[\w:-]+ (failed|timeout)$/.test(error.message) ? error.message : 'source or artifact check';
		return;
	}
	for (const group of groups.filter(g => candidate ? g !== '2.2' : g === '2.2')) {
		const work = path.join(temp, group);
		const row = { project, group, pass: false };
		report.rows.push(row);
		const start = Date.now();
		try {
			probe.prepare(project, group, source.dir, work);
			const env = { ...source.env, _ENV: 'local' };
			await run(work, env, 'probe', process.execPath, [path.join(__dirname, 'probe.js'), project, group]);
			row.observations = read(path.join(work, 'result.json'));
			row.pass = true;
		} catch (error) {
			row.stage = error.message === 'probe timeout' ? 'probe timeout' : 'business checks';
			const detail = path.join(work, 'failure.json');
			if (fs.existsSync(detail)) {
				const { location, phase, status, timeout } = read(detail);
				if (location) row.location = location;
				if (phase) row.phase = phase;
				if (Number.isInteger(status)) row.lastHttpStatus = status;
				if (timeout) row.requestTimeout = true;
			}
		} finally {
			row.ms = Date.now() - start;
		}
	}
}

async function main(args) {
	const archive = takeArchive(args);
	if (process.exitCode) return;
	if (args.length !== 2 || args.some(arg => !arg || arg.startsWith('-'))) {
		console.error('npm run verify:v3-07 -- [--archive <local-candidate.tgz>] <Resume Studio Git directory> <AI Radar Git directory>');
		process.exitCode = 2;
		return;
	}
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-field-')));
	const cache = process.env.npm_config_cache || path.join(os.homedir(), '.npm');
	const report = { node: process.version, platform: process.platform, arch: process.arch, builds: [], rows: [] };
	try {
		const candidate = archive || pack(tmp, cache);
		for (const [index, project] of Object.keys(projects).entries()) {
			const repo = path.resolve(args[index]);
			await trial(repo, project, tmp, cache, null, report);
			await trial(repo, project, tmp, cache, candidate, report);
		}
		const result = verdict(report.rows);
		console.log(JSON.stringify({ ...report, ...result }, null, 2));
		if (result.engineering !== 'passed') process.exitCode = 1;
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}

main(process.argv.slice(2)).catch(() => {
	console.error('Unable to build, pack or clean up the isolated trial.');
	process.exitCode = 1;
});
