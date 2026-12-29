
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
