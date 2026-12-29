const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { generateCapabilitySnapshot } = require('@fsiaonma/elpis/nest');

const root = path.resolve(__dirname, '../..');
const cli = path.join(root, 'dist/cli.js');
const manifest = 'elpis.capabilities.json';
const snapshot = 'elpis.impact.json';
const id = 'stock.read';
const declaration = {
	id, purpose: '查询库存', implementation: 'src/stock.ts#read', contract: 'sku', rules: 'rules.md',
	analysis: { sources: ['src'], knowledge: [{ category: 'business_rule', title: '核对公开库存', quote: 'fixture-secret' }] }
};

function invoke(cwd, args, status = 0) {
	const p = spawnSync(process.execPath, [cli, 'capability', ...args], { cwd, env: {}, encoding: 'utf8', timeout: 8000 });
	assert.ifError(p.error);
	assert.equal(p.status, status, p.stderr + p.stdout);
	assert.equal(p.stderr, '');
	assert.doesNotMatch(p.stdout, /fixture-secret|privatePrompt|require\(|process\.env|\.\.\//);
	assert.equal(p.stdout.trim().split('\n').length, 1);
	return JSON.parse(p.stdout);
}

describe('V3-05A 单项目取证', function() {
	this.timeout(20000);
	let dir;
	const write = (file, data) => {
		const dest = path.join(dir, file);
		fs.mkdirSync(path.dirname(dest), { recursive: true });
		fs.writeFileSync(dest, typeof data === 'string' ? data : JSON.stringify(data));
	};
	const generate = (status = 0) => invoke(dir, ['snapshot'], status);
	const check = (status = 0) => invoke(dir, ['snapshot', '--check'], status).state;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-independent-'));
		write(manifest, [declaration]);
		write('src/stock.ts', 'export const read = () => 12;');
		write('rules.md', '库存规则\r\nonly fixture-secret\r\n');
		write('src/api.ts', "import { read } from './stock';");
	});
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

	it('V3-07 声明文件允许无初始值的常量，保留直接引用并拒绝损坏的声明和普通源码', () => {
		for (const ext of ['ts', 'mts', 'cts']) {
			write('src/schema.d.' + ext, "export const location: string;\nexport { read } from './stock';");
		}
		assert.deepEqual(generate().items[0].imports.map(({ from, line }) => [from, line]), [
			['src/api.ts', 1], ['src/schema.d.cts', 2], ['src/schema.d.mts', 2], ['src/schema.d.ts', 2]
		]);
		write('src/ordinary.mts', 'export const location: string;');
		assert.equal(generate(1).error, 'ANALYSIS_SOURCE_ERROR');
		fs.unlinkSync(path.join(dir, 'src/ordinary.mts'));
		write('src/schema.d.mts', 'export const location: ;');
		assert.equal(generate(1).error, 'ANALYSIS_SOURCE_ERROR');
	});

	it('无需任何外部工具，从仓库声明重建原有依赖、三项引用和摘要', () => {
		const previous = JSON.parse(fs.readFileSync(path.join(root, snapshot)));
		assert.deepEqual(invoke(root, ['snapshot']), previous);
		assert.equal(invoke(root, ['snapshot', '--check']).state, 'matched');
		assert.equal(typeof generateCapabilitySnapshot, 'function');
		assert.equal(require('@fsiaonma/elpis').generateCapabilitySnapshot, generateCapabilitySnapshot);
		assert.deepEqual(generateCapabilitySnapshot(), previous);
	});

	it('从零生成、复核、新增调用者、重建再查。只读取材料，不执行 JS 或脚本', () => {
		const trap = "require('node:fs').writeFileSync('executed','fixture-secret');";
		write('src/extra.js', trap + "\n// import {read} from './stock'\nconst text = \"require('./stock')\";");
		write('src/ignored.md', "require('./stock');");
		write('src/node_modules/x/unreadable.js', 'not valid js !');
		write('outside/call.ts', "export * from '../src/stock';");
		write('package.json', { scripts: { prepare: 'node src/extra.js' } });
		assert.equal(check(3), 'absent');
		const first = generate();
		assert.equal(fs.existsSync(path.join(dir, snapshot)), false);
		assert.deepEqual(first.items[0].imports, [{ from: 'src/api.ts', line: 1, claimId: 'dep-1' }]);
		assert.deepEqual(first.items[0].knowledge, [{ category: 'business_rule', title: '核对公开库存', line: 2 }]);
		write(snapshot, first);
		assert.equal(check(), 'matched');
		assert.equal(invoke(dir, ['impact', '查询库存']).impact.knowledge[0].line, 2);
		write('src/new.ts', "export * from './stock';");
		assert.equal(check(3), 'stale');
		assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, snapshot))), first);
		const updated = generate();
		assert.equal(updated.items[0].imports.length, 2);
		write(snapshot, updated);
		assert.equal(check(), 'matched');
		write('src/api.ts', '// no import');
		assert.equal(invoke(dir, ['impact', id]).impact.state, 'stale');
		assert.equal(fs.existsSync(path.join(dir, 'executed')), false);
	});

	it('真实语法定位跨目录引用、重导出、CommonJS、Vue 脚本和 TS 的 .js 映射，顺序稳定', () => {
		write('src/z.vue', '<template><i/></template>\n<script setup lang="ts">\nimport { read } from "./stock"\n</script>');
		write('src/lib/index.ts', "/* fixture-secret */\nexport {\n read\n} from '../stock.js';");
		write('src/b.cjs', "module.exports = require('./stock');");
		write('src/b.tsx', "import './stock.ts';\nexport const node = <div />;");
		write('src/wrong.ts', "import './sub/stock'; import 'stock';");
		write('src/sub/stock.ts', 'export const other = 2;');
		const result = generate();
		assert.deepEqual(result, generate());
		assert.deepEqual(result.items[0].imports.map(e => [e.from, e.line]), [
			['src/api.ts', 1], ['src/b.cjs', 1], ['src/b.tsx', 1], ['src/lib/index.ts', 2], ['src/z.vue', 3]
		]);
	});

	it('多个能力独立选取来源。未选择分析的旧声明仍可查询，禁止空配置生成和重复 ID', () => {
		const other = { ...declaration, id: 'other', implementation: 'src/lib/index.ts', analysis: { sources: ['src'] } };
		const old = { ...declaration, id: 'old', analysis: undefined };
		write('src/lib/index.ts', 'export const helper = 0;');
		write('src/go.js', "import './lib';");
		write(manifest, [old, declaration, other]);
		const { items } = generate();
		assert.deepEqual(items.map(row => row.id), [id, 'other']);
		assert.deepEqual(items[1].imports, [{ from: 'src/go.js', line: 1, claimId: 'dep-1' }]);
		assert.deepEqual(items[1].knowledge, []);
		write(manifest, [old]);
		assert.equal(generate(1).error, 'ANALYSIS_NOT_CONFIGURED');
		assert.equal(invoke(dir, ['show', 'old']).view.id, 'old');
		write(manifest, [declaration, declaration]);
		assert.equal(generate(1).error, 'DUPLICATE_CAPABILITY_ID');
	});

	it('相对目录可带 ./ 和尾部斜线，重叠范围去重。检查损坏或链接快照时保留原件', () => {
		write(manifest, [{ ...declaration, implementation: './src/stock.ts#read', rules: './rules.md',
			analysis: { ...declaration.analysis, sources: ['./src/', 'src'] } }]);
		const result = generate();
		assert.equal(result.items[0].imports.length, 1);
		write(snapshot, result);
		assert.equal(check(), 'matched');
		assert.equal(invoke(dir, ['impact', id]).impact.state, 'matched');
		write(snapshot, '{');
		assert.equal(check(3), 'invalid');
		assert.equal(fs.readFileSync(path.join(dir, snapshot), 'utf8'), '{');
		fs.unlinkSync(path.join(dir, snapshot));
		fs.symlinkSync(path.join(dir, 'rules.md'), path.join(dir, snapshot));
		assert.equal(check(3), 'invalid');
		assert.ok(fs.lstatSync(path.join(dir, snapshot)).isSymbolicLink());
		assert.equal(invoke(dir, ['snapshot', '--write'], 2).error, 'USAGE');
	});

	it('引用必须唯一、非空且来自声明指定的资料，失败不输出原文或残缺记录', () => {
		for (const value of ['no match', 'fixture-secret\nfixture-secret', 'fixture-secret fixture-secret']) {
			write('rules.md', value);
			assert.deepEqual(generate(1), { version: 1, error: 'INVALID_CITATION' });
		}
		write('rules.md', 'fixture-secret');
		for (const changes of [{ quote: '' }, { category: 'decision' }, { category: 'constructor' }, { title: ' ' }]) {
			const note = { ...declaration.analysis.knowledge[0], ...changes };
			write(manifest, [{ ...declaration, analysis: { sources: ['src'], knowledge: [note] } }]);
			assert.equal(generate(1).error, 'INVALID_CITATION');
		}
	});

	it('拒绝路径越界、符号链接、不完整语法、超限材料和歧义导入', () => {
		for (const sources of [[], ['..'], ['/tmp'], ['src/../src'], ['src/node_modules'], ['not-a-directory']]) {
			write(manifest, [{ ...declaration, analysis: { sources } }]);
			assert.ok(generate(1).error);
		}
		write(manifest, [declaration]);
		write('src/stock.js', 'export const other = 1;');
		assert.equal(generate(1).error, 'AMBIGUOUS_IMPORT');
		fs.unlinkSync(path.join(dir, 'src/stock.js'));
		write('src/bad.ts', 'const fixture-secret = ');
		assert.equal(generate(1).error, 'ANALYSIS_SOURCE_ERROR');
		write('src/bad.ts', ' '.repeat(1024 * 1024 + 1));
		assert.equal(generate(1).error, 'ANALYSIS_SOURCE_ERROR');
		fs.unlinkSync(path.join(dir, 'src/bad.ts'));
		fs.symlinkSync(dir, path.join(dir, 'src/link'));
		assert.equal(generate(1).error, 'ANALYSIS_SOURCE_ERROR');
		fs.unlinkSync(path.join(dir, 'src/link'));
		fs.unlinkSync(path.join(dir, 'rules.md'));
		fs.symlinkSync(path.join(dir, 'src/api.ts'), path.join(dir, 'rules.md'));
		assert.equal(generate(1).error, 'ANALYSIS_SOURCE_ERROR');
	});
});
