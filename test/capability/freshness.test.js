const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { queryCapabilityImpact } = require('@fsiaonma/elpis');
const cli = require.resolve('../../dist/cli');
const manifest = 'elpis.capabilities.json';
const snapshot = 'elpis.impact.json';
const note = { category: 'business_rule', title: '库存规则', quote: 'fixture-secret' };
const item = {
	id: 'stock.read', purpose: '查库存', contract: 'sku', implementation: 'src/stock.ts#read',
	rules: 'rules.md', skills: ['read-stock'], analysis: { sources: ['src'], knowledge: [note] }
};

describe('V3-14 影响证据的范围和时效', function() {
	this.timeout(15000);
	let dir;
	function write(name, value) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
	}
	function run(args, status = 0) {
		const result = spawnSync(process.execPath, [cli, 'capability', ...args], {
			cwd: dir, env: {}, timeout: 6000, encoding: 'utf8',
		});
		assert.ifError(result.error);
		assert.equal(result.status, status, result.stdout + result.stderr);
		assert.equal(result.stderr, '');
		assert.equal(result.stdout.trim().split('\n').length, 1);
		assert.doesNotMatch(result.stdout, /fixture-secret|secret-name|process\.env|private-note|\.\.\//);
		return JSON.parse(result.stdout);
	}
	const quick = () => run(['impact', item.id]);
	const strict = (code = 0) => run(['impact', '调整库存显示', '--strict'], code);
	function save() {
		const doc = run(['snapshot']);
		write(snapshot, doc);
		return doc;
	}
	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-coverage-'));
		write(manifest, [item]);
		write('src/stock.ts', 'export const read = () => 7;');
		write('src/api.ts', "import { read } from './stock';");
		write('rules.md', '# 库存规则\nfixture-secret');
	});
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

	it('新增引用后快查仍局部一致，严格查询和全量复核拒绝过期证据，审核后可恢复', () => {
		const original = save();
		write('src/new.ts', "export * from './stock';");
		assert.equal(quick().impact.state, 'matched');
		assert.equal(run(['snapshot', '--check'], 3).state, 'stale');
		const { coverage } = quick();
		assert.equal(coverage.mode, 'quick');
		assert.equal(coverage.recorded, 'matched');
		assert.equal(coverage.rescan, 'not-run');
		assert.equal(coverage.scan, undefined);
		assert.ok(coverage.limits.includes('outside-sources'));
		const report = strict(3);
		assert.equal(report.coverage.mode, 'strict');
		assert.equal(report.coverage.recorded, 'matched');
		assert.equal(report.coverage.rescan, 'completed');
		assert.deepEqual(report.coverage.scan.sources, ['src']);
		assert.equal(report.coverage.scan.files, 3);
		assert.equal(report.coverage.scan.imports, 2);
		assert.ok(report.coverage.elapsedMs >= 0);
		assert.deepEqual(report.impact, { state: 'stale' });
		assert.equal(report.verification.acceptance, 'not-run');
		assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, snapshot))), original);
		save();
		assert.deepEqual(strict().impact.imports.map(edge => edge.from), ['src/api.ts', 'src/new.ts']);
		write('src/new.ts', '// removed');
		assert.equal(strict(3).coverage.recorded, 'stale');
		assert.deepEqual(strict(3).impact, { state: 'stale' });
	});

	it('可确定的延迟导入参与重建，非字面量仅报告复核缺口，注释、普通字符串不计入', () => {
		save();
		write('src/lazy.vue', "<script setup lang=\"ts\">\n// import(name)\nconst text = 'require(name)';\nconst a = import('./stock.js');\n</script>");
		const candidate = run(['snapshot']);
		assert.deepEqual(candidate.items[0].imports[1], { from: 'src/lazy.vue', claimId: 'dep-2', line: 4 });
		assert.equal(strict(3).impact.state, 'stale');
		write(snapshot, candidate);
		assert.equal(strict().coverage.scan.dynamic, 0);
		write('src/late.js', "const value = 'secret-name'; import(value); require('./' + value);");
		const report = strict(3);
		assert.equal(report.coverage.scan.dynamic, 2);
		assert.equal(report.coverage.recorded, 'matched');
		assert.deepEqual(report.impact, { state: 'unavailable' });
		assert.equal(run(['snapshot', '--check']).state, 'matched');
	});

	it('类型引用和常量模板可提取，Vite 批量导入只给有限的待复核位置', () => {
		save();
		write('src/typed.ts', "type Stock = import('./stock').Stock;\nconst lazy = import(`./stock`);");
		assert.equal(strict(3).impact.state, 'stale');
		const next = save();
		assert.deepEqual(next.items[0].imports.map(x => x.line), [1, 1, 2]);
		assert.equal(strict().impact.state, 'matched');
		write('src/glob.js', "import.meta.glob('./secret-name/*.ts');\n".repeat(20));
		const { scan } = strict(3).coverage;
		assert.equal(scan.dynamic, 20);
		assert.equal(scan.review.length, 16);
		assert.deepEqual(scan.review[0], { kind: 'dynamic', file: 'src/glob.js', line: 1 });
		assert.equal(scan.review[15].line, 16);
	});

	it('只读取所选能力的批准范围，标注跳过项、非相对路径、越界入口和未解析引用', () => {
		const target = { ...item, analysis: { sources: ['./src/', 'src'], knowledge: [note] } };
		write(manifest, [target]);
		write('outside/bad.ts', 'const invalid = ; // private-note');
		write('src/.hidden/x.ts', 'const invalid = ; // private-note');
		write('src/dist/x.ts', 'const invalid = ; // private-note');
		write('src/pkg.js', "import 'secret-name'; require('node:fs').writeFileSync('executed', '');");
		save();
		write(manifest, [target, { ...item, id: 'other', purpose: 'other', analysis: { sources: ['outside'] } }]);
		const { scan } = strict().coverage;
		assert.deepEqual(scan.sources, ['src']);
		assert.equal(scan.files, 3);
		assert.equal(scan.nonRelative, 2);
		assert.equal(scan.ignored, 2);
		assert.equal(run(['snapshot', '--check'], 1).error, 'ANALYSIS_SOURCE_ERROR');
		write(manifest, [{ ...target, entries: ['GET /stock', 'outside/bad.ts#lookup', 'src/api.ts'] }]);
		save();
		assert.equal(strict(3).coverage.scan.uncoveredEntries, 1);
		write('src/extra.ts', "import '../outside/bad'; import './absent';");
		const gaps = strict(3).coverage.scan;
		assert.equal(gaps.unresolved, 2);
		assert.deepEqual(gaps.review[0], { kind: 'unresolved', file: 'src/extra.ts', line: 1 });
		assert.equal(fs.existsSync(path.join(dir, 'executed')), false);
	});

	it('标题可复用唯一原文，显式引文不回退到标题，行移动自动定位且不自动批准', () => {
		const citation = { category: 'business_rule', title: '库存规则' };
		function declare(n) {
			write(manifest, [{ ...item, analysis: { sources: ['src'], knowledge: [n] } }]);
		}
		declare(citation);
		assert.deepEqual(save().items[0].knowledge, [{ ...citation, line: 1 }]);
		write('rules.md', 'changed\n# 库存规则\nfixture-secret');
		assert.deepEqual(strict(3).impact, { state: 'stale' });
		save();
		assert.equal(strict().impact.knowledge[0].line, 2);
		declare({ ...citation, quote: 'private-note' });
		const invalid = strict(3);
		assert.equal(invalid.coverage.recorded, 'matched');
		assert.equal(invalid.coverage.error, 'INVALID_CITATION');
		assert.deepEqual(invalid.impact, { state: 'unavailable' });
		declare(citation);
		write('rules.md', '库存规则 库存规则');
		assert.equal(run(['snapshot'], 1).error, 'INVALID_CITATION');
	});

	it('缺配置、无记录、损坏快照、非法来源、解析失败、超限或链接均不返回旧位置', () => {
		assert.equal(strict(3).impact.state, 'absent');
		write(snapshot, '{');
		assert.equal(strict(3).impact.state, 'invalid');
		save();
		write(manifest, [{ ...item, analysis: undefined }]);
		assert.equal(quick().impact.state, 'matched');
		assert.equal(strict(3).coverage.rescan, 'not-configured');
		assert.equal(strict(3).impact.state, 'unavailable');
		write(manifest, [{ ...item, analysis: { sources: ['../secret-name'] } }]);
		assert.equal(strict(3).coverage.error, 'ANALYSIS_SOURCE_ERROR');
		write(manifest, [item]);
		for (const content of ['const invalid = ; // private-note', ' '.repeat(1024 * 1024 + 1)]) {
			write('src/bad.ts', content);
			const report = strict(3);
			assert.equal(report.coverage.rescan, 'failed');
			assert.equal(report.coverage.scan, undefined);
			assert.deepEqual(report.impact, { state: 'unavailable' });
		}
		fs.symlinkSync(dir, path.join(dir, 'src/link'));
		fs.unlinkSync(path.join(dir, 'src/bad.ts'));
		assert.equal(strict(3).coverage.error, 'ANALYSIS_SOURCE_ERROR');
		assert.equal(quick().impact.state, 'matched');
	});

	it('程序接口与 CLI 同源，版本核对独立，普通查询不访问分析配置，拒绝错误选项', () => {
		save();
		const cwd = process.cwd();
		try {
			process.chdir(dir);
			const lookup = options => queryCapabilityImpact(item.id, [item], undefined, options);
			const untouched = { ...item, get analysis() { throw Error('private-note'); } };
			assert.equal(queryCapabilityImpact(item.id, [untouched]).impact.state, 'matched');
			const report = lookup({ strict: true });
			assert.equal(report.view.bindings[0].verification, undefined);
			const { version, ...command } = strict();
			assert.equal(version, 1);
			assert.deepEqual({ ...report, coverage: { ...report.coverage, elapsedMs: 0 } },
				{ ...command, coverage: { ...command.coverage, elapsedMs: 0 } });
			assert.equal(lookup({ strict: true, expectedRevision: 'v1' }).view.bindings[0].verification.state, 'unknown');
			assert.throws(() => lookup({ strict: 'false' }), /strict/);
			assert.equal(run(['impact', item.id, '--write'], 2).error, 'USAGE');
			assert.equal(run(['impact', item.id, '--strict', '--strict'], 2).error, 'USAGE');
		} finally {
			process.chdir(cwd);
		}
	});
});
