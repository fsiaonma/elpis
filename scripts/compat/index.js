const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { discover, select, git, target } = require('./projects');
const { takeArchive } = require('./candidate-archive');
const { verify, verdict } = require('./verify');

const root = path.resolve(__dirname, '../..');
const labels = { pass: '通过', regression: '仅候选失败', 'both-failed': '两侧失败，需核对',
	'same-failures': '与基线失败项一致', unconfirmed: '无独立基线' };

function revision(dir) {
	const lines = git(dir, 'status', '--porcelain=v2', '--branch').trim().split('\n');
	const commit = lines.find(line => line.startsWith('# branch.oid ')).split(' ').pop();
	return commit.slice(0, 10) + (lines.some(line => !line.startsWith('#')) ? '*' : '');
}

function describe(steps) {
	return steps.map(s => {
		if (s.status === 'skip') return s.name + ' 跳过（' + s.reason + '）';
		if (s.status === 'fail') {
			const detail = s.errors ? s.errors + ' 处 TS 错误' : s.counts?.tests ?
				`${s.counts.pass} 通过，${s.counts.fail} 失败，${s.counts.skipped} 跳过` : s.reason;
			return s.name + ' 失败（' + detail + '）' + (s.log ? ' [' + s.log + '](' + s.log + ')' : '');
		}
		if (s.templates) return s.name + ' ✓ ' + s.templates + ' 个模板';
		if (s.files) return s.name + ' ✓ 补编 ' + s.files + ' 个文件';
		if (s.counts?.tests) return s.name + ' ✓ ' + s.counts.pass + '/' + s.counts.tests + '，跳过 ' + (s.counts.skipped || 0);
		return s.name + ' ✓';
	}).join(' · ');
}

function render(report) {
	const failures = report.results.filter(r => r.status === 'fail');
	const lines = [
		'# Elpis 兼容性验证 ' + report.version, '',
		[report.startedAt, report.node, report.npm, report.revision].filter(Boolean).join(' · '), '',
		'归档完整性 `' + report.integrity + '`', '',
		'已检查 ' + report.results.length + '/' + report.total + ' 个项目，失败 ' + failures.length + ' 个。星号表示包含未提交的工作区内容。', '',
		'对照使用项目原锁文件。相同失败项只比较测试名称和 TypeScript 诊断，仍计入失败。', '',
		'| 项目 | 源码 | 原声明 / 锁定 / 安装 | 结论 | 执行结果 |',
		'| --- | --- | --- | --- | --- |',
	];
	for (const p of report.results) {
		const versions = [p.declared, p.locked, (p.linked ? 'link ' : '') + (p.installed || '—')].join(' / ');
		lines.push('| ' + [p.name, '`' + p.revision + '`', versions, labels[p.verdict], describe(p.steps)]
			.map(value => value.replaceAll('|', '\\|').replaceAll('\n', ' ')).join(' | ') + ' |');
	}
	for (const p of failures) {
		lines.push('', '### ' + p.name + ' 的原锁文件对照', '',
			p.baseline ? describe(p.baseline.steps) : '无可独立安装的锁定版本。');
	}
	return lines.join('\n') + '\n';
}

function pack(temp) {
	const [info] = JSON.parse(execFileSync('npm', ['pack', '--offline', '--json', '--pack-destination', temp,
		'--cache', path.join(temp, 'cache')], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
	if (info.name !== target || !info.integrity) throw new Error('未得到 Elpis 归档');
	return { version: info.version, integrity: info.integrity, file: path.join(temp, info.filename) };
}

async function main(args) {
	const archive = takeArchive(args);
	if (process.exitCode) return;
	if (archive && !['--project', '--all'].includes(args[0])) throw new Error('请指定 --project 或 --all');
	const list = discover(path.dirname(root));
	const projects = select(list, args);
	if (!projects.length) {
		for (const p of list) console.log(p.name, p.declared, 'lock=' + p.locked, (p.linked ? 'link=' : 'installed=') +
			p.installed, p.build.join(' + '), p.tests.join(' + ') || '无测试脚本');
		console.log('共 ' + list.length + ' 个项目。指定 --project <目录名>（可重复）或 --all 执行。');
		return;
	}
	const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-pack-'));
	try {
		const base = path.join(root, 'outputs/compat');
		fs.mkdirSync(base, { recursive: true });
		const out = fs.mkdtempSync(path.join(base, new Date().toISOString().replace(/[:.]/g, '-') + '-'));
		console.log('报告目录', out);
		const candidate = archive || pack(temp);
		const report = {
			version: candidate.version, integrity: candidate.integrity, startedAt: new Date().toISOString(),
			revision: revision(root), total: projects.length,
			node: process.version, npm: 'npm ' + execFileSync('npm', ['-v'], { encoding: 'utf8' }).trim(),
			results: [],
		};
		const options = { out, cache: process.env.npm_config_cache || path.join(os.homedir(), '.npm'), timeout: 360000 };
		for (const p of projects) {
			console.log('检查', p.name);
			const source = revision(p.dir);
			const next = await verify(p, candidate, options);
			let baseline;
			if (next.status === 'fail' && p.locked && p.locked !== 'link') {
				console.log(p.name, '复测原锁定版本', p.locked);
				baseline = await verify(p, null, options);
			}
			const result = { name: p.name, revision: source, declared: p.declared, locked: p.locked, installed: p.installed, linked: p.linked,
				...next, baseline, verdict: verdict(next, baseline) };
			report.results.push(result);
			console.log(p.name, labels[result.verdict], describe(next.steps));
			fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
			fs.writeFileSync(path.join(out, 'report.md'), render(report));
			if (next.status === 'fail') process.exitCode = 1;
		}
	} finally {
		fs.rmSync(temp, { recursive: true, force: true });
	}
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
	console.error(error.message);
	process.exitCode = 1;
});
module.exports = { render };
