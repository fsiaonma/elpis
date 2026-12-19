const assert = require('assert');
const path = require('path');
const prodConfig = require('../../app/vite/config/vite.prod.js');

const { manualChunks } = prodConfig.build.rollupOptions.output;
const elpisApp = path.resolve(__dirname, '../../app');

describe('生产构建的分包规则', () => {
	it('第三方依赖进 vendor', () => {
		assert.strictEqual(manualChunks('/biz/node_modules/vue/dist/vue.runtime.esm-bundler.js'), 'vendor');
		assert.strictEqual(manualChunks(path.join(elpisApp, '../node_modules/element-plus/es/index.mjs')), 'vendor');
	});

	it('框架自带的页面入口不进 vendor，即使框架本身装在 node_modules 里', () => {
		// 从 npm 安装时，elpisApp 就是 <业务仓>/node_modules/@fsiaonma/elpis/app
		assert.strictEqual(manualChunks(path.join(elpisApp, 'pages/dashboard/entry.dashboard.js')), undefined);
		assert.strictEqual(manualChunks(path.join(elpisApp, 'pages/boot.js')), undefined);
		assert.strictEqual(manualChunks(path.join(elpisApp, 'pages/dashboard/dashboard.vue') + '?vue&type=script'), undefined);
	});

	it('框架自带的公共组件进 common', () => {
		assert.strictEqual(manualChunks(path.join(elpisApp, 'pages/common/curl.js')), 'common');
		assert.strictEqual(manualChunks(path.join(elpisApp, 'pages/widgets/schema-table/schema-table.vue')), 'common');
	});

	it('业务仓的页面各自成包，公共组件进 common', () => {
		assert.strictEqual(manualChunks('/biz/app/pages/fitroom/entry.fitroom.js'), undefined);
		assert.strictEqual(manualChunks('/biz/app/pages/widgets/header-container/header-config.js'), 'common');
	});
});
