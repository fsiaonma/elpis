
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
function exercise(page, files, check) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-guide-'));
	try {
		const source = fs.readFileSync(path.join(root, 'docs/guide', page + '.md'), 'utf8');
		const blocks = new Map([...source.matchAll(/^`([\w./-]+)`\n\n```\w+\n([\s\S]*?)^```$/gm)].map(m => [m[1], m[2]]));
		for (const name of files) {
			assert.ok(blocks.has(name), name);
			fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
			fs.writeFileSync(path.join(dir, name), blocks.get(name), { flag: 'wx' });
		}
		fs.mkdirSync(path.join(dir, 'node_modules/@fsiaonma'), { recursive: true });
		fs.symlinkSync(root, path.join(dir, 'node_modules/@fsiaonma/elpis'), 'junction');
		check(dir, (...args) => execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8', timeout: 15000 }));
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

it('DX-10 极简教程经真实 Job 和 Skill 分派，对比权限和回答', function() {
	this.timeout(20000);
	exercise('first-agent', ['config/config.default.js', 'config/config.local.js', 'dist/jobs/check.job.js',
		'dist/agents/clerk.agent.js', 'dist/skills/stock.skill.js', 'run.js'], (dir, run) => {
		for (const file of ['elpis.capabilities.json', 'src']) {
			fs.cpSync(path.join(root, 'examples/stock', file), path.join(dir, file), { recursive: true });
		}
		const output = run('run.js');
		for (const label of ['denied 0', 'wrong 1', 'fixed 1']) assert.ok(output.includes(label), label);
	});
});

it('DX-11 原业务无框架依赖，能找到新增调用方并提示范围外入口', () => {
	exercise('adopt', ['src/price.js', 'src/cart.js', 'legacy/outside.js', 'verify.js', 'rules.md', 'elpis.capabilities.json', 'src/report.js'], (dir, run) => {
		const cli = (...args) => JSON.parse(run(path.join(root, 'dist/cli.js'), 'capability', ...args));
		const report = path.join(dir, 'src/report.js');
		fs.renameSync(report, path.join(dir, 'later.js'));
		assert.match(run('verify.js'), /price OK/);
		const before = cli('snapshot');
		assert.deepEqual(before.items[0].imports.map(x => x.from), ['src/cart.js']);
		fs.writeFileSync(path.join(dir, 'elpis.impact.json'), JSON.stringify(before));
		fs.renameSync(path.join(dir, 'later.js'), report);
		assert.equal(cli('impact', 'price.read').impact.state, 'matched');
		assert.throws(() => cli('impact', 'price.read', '--strict'), e =>
			e.status === 3 && JSON.parse(e.stdout).impact.state === 'stale');
		const updated = cli('snapshot');
		assert.deepEqual(updated.items[0].imports.map(x => x.from), ['src/cart.js', 'src/report.js']);
		fs.writeFileSync(path.join(dir, 'elpis.impact.json'), JSON.stringify(updated));
		assert.equal(cli('snapshot', '--check').state, 'matched');
		assert.throws(() => cli('impact', 'price.read', '--strict'), e =>
			e.status === 3 && JSON.parse(e.stdout).impact.state === 'unavailable' &&
			JSON.parse(e.stdout).coverage.scan.uncoveredEntries === 1);
		const manifest = path.join(dir, 'elpis.capabilities.json');
		const definitions = JSON.parse(fs.readFileSync(manifest, 'utf8'));
		definitions[0].analysis.sources.push('legacy');
		fs.writeFileSync(manifest, JSON.stringify(definitions));
		const expanded = cli('snapshot');
		assert.equal(expanded.items[0].imports.length, 3);
		fs.writeFileSync(path.join(dir, 'elpis.impact.json'), JSON.stringify(expanded));
		assert.equal(cli('impact', 'price.read', '--strict').impact.state, 'matched');
		assert.match(run('verify.js'), /price OK/);
	});
});
