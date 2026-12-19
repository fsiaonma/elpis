const path = require('path');

// 框架自己的 app 目录。从 npm 安装时它位于业务仓的 node_modules/@fsiaonma/elpis/app
const elpisAppDir = path.resolve(__dirname, '../..') + path.sep;

/**
 * 分包规则：第三方依赖进 vendor，公共组件进 common，其余（页面入口、各页面）各自成包。
 *
 * 框架自带的页面源码要先单独判断：从 npm 安装后它们的路径里也带 node_modules，
 * 如果当成第三方依赖打进 vendor，dashboard 等入口会被并进公共包，
 * 业务页面加载 vendor 时就会把 dashboard 一起执行。
 */
function manualChunks(id) {
	const file = path.normalize(id.split('?')[0]);
	if (file.startsWith(elpisAppDir)) {
		return /common|widgets/.test(file.slice(elpisAppDir.length)) ? 'common' : undefined;
	}
	if (/node_modules/.test(id)) {
		return 'vendor';
	}
	if (/common|widgets/.test(id)) {
		return 'common';
	}
}

module.exports = {
	base: '/dist/prod/',
	build: {
		outDir: path.resolve(process.cwd(), 'app/public/dist/prod'),
		rollupOptions: {
			output: {
				entryFileNames: 'js/[name]-[hash].js',
				chunkFileNames: 'js/[name]-[hash].js',
				assetFileNames(assetInfo) {
					const name = assetInfo.names?.[0] || assetInfo.name || '';
					if (name.endsWith('.css')) {
						return 'css/[name]-[hash][extname]';
					}
					return 'assets/[name]-[hash][extname]';
				},
				manualChunks
			}
		}
	},
	esbuild: {
		drop: ['console', 'debugger']
	}
};
