const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const pkg = require('../../package.json');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

describe('V3-16 本地候选版', () => {
	it('双语产品介绍不绑定归档，升级指南只使用当前包', () => {
		assert.ok(!['3.0.0-rc.0', '3.0.0-rc.1'].includes(pkg.version));
		const archive = /fsiaonma-elpis-[\d.rc-]+\.tgz/g;
		for (const name of ['README.md', 'README.zh-CN.md']) {
			assert.equal(read(name).match(archive), null, name);
		}
		const files = read('docs/guide/upgrade-3.0.md').match(archive);
		assert.deepEqual([...new Set(files)], ['fsiaonma-elpis-' + pkg.version + '.tgz']);
	});
	it('两份清单和试装入口区分 Node 运行要求与开发锁要求', () => {
		const lock = require('../../package-lock.json');
		assert.equal(pkg.engines?.node, '>=22.12.0');
		assert.deepEqual(pkg.engines, lock.packages[''].engines);
		for (const name of ['README.md', 'README.zh-CN.md', 'docs/guide/quick-start.md', 'docs/guide/upgrade-3.0.md']) {
			const text = read(name);
			assert.doesNotMatch(text, /20\.19/);
			for (const v of ['22.12.0', '22.22.3', '24.15.0']) assert.ok(text.includes(v), name + ' ' + v);
		}
	});
	it('公开模型对照与原始交付及成本一致，保留格式偏差与选型缺口', () => {
		const report = require('../../sdd/part5-ai-engineering/release/v3-15-results.json');
		const raw = read('sdd/part5-ai-engineering/release/v3-15-deliveries.jsonl');
		assert.equal(createHash('sha256').update(raw).digest('hex'), report.sha256);
		const rows = raw.trim().split('\n').map((line, index) => {
			const rec = JSON.parse(line);
			const grade = report.rows[index];
			assert.equal(rec.id, grade.id);
			assert.equal(createHash('sha256').update(rec.raw).digest('hex'), rec.responseHash);
			return { ...rec, ...grade };
		});
		const summary = require('../../scripts/study/report').summarize(rows);
		assert.ok(summary.complete);
		assert.deepEqual(summary.byModel, report.byModel);
		assert.deepEqual(summary.gain, report.gain);
		const page = read('sdd/part5-ai-engineering/dx/dx-03-benchmark.md');
		for (const [model, results] of Object.entries(summary.byModel)) {
			const columns = ['nest-vue', '2.2', 'core', 'harness'].map(g => results[g].passed + '/' + results[g].attempts);
			assert.ok(page.includes('| ' + model + ' | ' + columns.join(' | ') + ' |'));
		}
		assert.ok(page.includes('3/6') && page.includes('未证实') && page.includes('独立选型'));
	});

	it('仅接受受信本地普通归档，按内容核对包名、版本及实际字节', () => {
		const { candidateArchive } = require('../../scripts/compat/candidate-archive');
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-archive-'));
		try {
			const file = path.join(tmp, 'test.tgz');
			const manifest = path.join(tmp, 'package/package.json');
			fs.mkdirSync(path.dirname(manifest));
			const pack = meta => {
				fs.writeFileSync(manifest, JSON.stringify(meta));
				execFileSync('tar', ['-czf', file, '-C', tmp, 'package']);
			};
			for (const bad of [undefined, 'https://example.invalid/test.tgz', tmp, file]) {
				assert.throws(() => candidateArchive(bad));
			}
			fs.writeFileSync(file, 'bad');
			assert.throws(() => candidateArchive(file));
			for (const meta of [{ name: 'other', version: pkg.version }, { name: pkg.name, version: '2.2.0' }]) {
				pack(meta);
				assert.throws(() => candidateArchive(file));
			}
			pack({ name: pkg.name, version: pkg.version });
			const link = path.join(tmp, 'link.tgz');
			fs.symlinkSync(file, link);
			assert.throws(() => candidateArchive(link));
			assert.deepEqual(candidateArchive(file), {
				file: fs.realpathSync(file), version: pkg.version,
				integrity: 'sha512-' + createHash('sha512').update(fs.readFileSync(file)).digest('base64')
			});
		} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
	});

	it('显式归档有误时终止，不能重新打包、安装或降级为扫描', () => {
		for (const [entry, rest] of [['field', ['a', 'b']], ['compat', ['--all']]]) {
			const run = spawnSync(process.execPath, [path.join(root, 'scripts', entry),
				'--archive', 'https://example.invalid/wrong.tgz', ...rest], {
				cwd: root, encoding: 'utf8', timeout: 3000, env: { PATH: '' }
			});
			assert.equal(run.status, 2);
			assert.match(run.stderr, /local-candidate\.tgz/);
		}
	});
});
