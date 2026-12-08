const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const elpisDepsFallbackPlugin = require('../../app/vite/plugins/elpis-deps-fallback-plugin');

const { isBareImport } = elpisDepsFallbackPlugin;

describe('业务页面找不到的依赖回落到框架自带的那一份', function() {
	this.timeout(60000);

	let tmpRoot;

	before(() => {
		// 放在系统临时目录：往上找不到任何 node_modules，相当于依赖没有被提升的业务仓
		tmpRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-deps-')));
		fs.mkdirSync(path.join(tmpRoot, 'node_modules/local-only'), { recursive: true });
		fs.writeFileSync(
			path.join(tmpRoot, 'node_modules/local-only/package.json'),
			JSON.stringify({ name: 'local-only', version: '1.0.0', main: 'index.js' })
		);
		fs.writeFileSync(path.join(tmpRoot, 'node_modules/local-only/index.js'), 'export const where = "business";\n');
	});

	after(() => {
		fs.rmSync(tmpRoot, { recursive: true, force: true });
	});

	async function bundle(code, plugins) {
		const { build } = await import('vite');
		fs.writeFileSync(path.join(tmpRoot, 'entry.js'), code);
		const result = await build({
			root: tmpRoot,
			configFile: false,
			logLevel: 'silent',
			plugins,
			build: {
				write: false,
				minify: false,
				lib: { entry: path.join(tmpRoot, 'entry.js'), formats: [ 'es' ], fileName: 'out' }
			}
		});
		const output = Array.isArray(result) ? result[0].output : result.output;
		return output.map(item => item.code ?? '').join('\n');
	}

	it('isBareImport 只认包名写法', () => {
		[ 'vue-router', 'pinia', 'element-plus/es/locale/lang/en', '@element-plus/icons-vue', '@scope/pkg/sub' ].forEach(source => {
			assert.strictEqual(isBareImport(source), true, source);
		});
		[ './a.js', '../a', '/abs/a.js', 'C:\\abs\\a.js', '$elpisCommon/curl.js', '\0virtual', 'http://x/y.js', '' ].forEach(source => {
			assert.strictEqual(isBareImport(source), false, source);
		});
	});

	it('没有这个插件时，业务仓里找不到的包会让构建失败', async () => {
		await assert.rejects(
			() => bundle('import { createPinia } from "pinia";\nexport default createPinia;\n', []),
			/pinia/
		);
	});

	it('有插件时，找不到的包（含子路径）从框架目录解析', async () => {
		const code = await bundle(
			[
				'import { createPinia } from "pinia";',
				'import { createRouter } from "vue-router";',
				'import en from "element-plus/es/locale/lang/en";',
				'export default [ createPinia, createRouter, en ];'
			].join('\n'),
			[ elpisDepsFallbackPlugin() ]
		);
		assert(code.indexOf('createPinia') > -1);
		assert(code.indexOf('createRouter') > -1);
	});

	it('业务仓自己有的包仍用业务仓的', async () => {
		const code = await bundle(
			'import { where } from "local-only";\nexport default where;\n',
			[ elpisDepsFallbackPlugin() ]
		);
		assert(code.indexOf('"business"') > -1);
	});

	it('两边都没有的包照常报错', async () => {
		await assert.rejects(
			() => bundle('import x from "no-such-package-anywhere";\nexport default x;\n', [ elpisDepsFallbackPlugin() ]),
			/no-such-package-anywhere/
		);
	});

	it('框架的构建配置启用了该插件', () => {
		const text = fs.readFileSync(path.resolve(__dirname, '../../app/vite/config/vite.base.js'), 'utf8');
		assert(text.indexOf('elpisDepsFallbackPlugin()') > -1);
	});
});
