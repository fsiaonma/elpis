const { jobStart } = require('./dist/job/job');

/** 编译构建前端工程，env 为 local 或 production。 */
function frontendBuild(env) {
	if (env === 'local') {
		require('./app/vite/dev.js')();
	} else if (env === 'production') {
		require('./app/vite/prod.js')();
	}
}

/** 透传项目配置到 Nest bootstrap。 */
function serverStart(options = {}) {
	return require('./dist/main').bootstrap(options);
}

// 与 index.d.ts 的转出保持一致，便于 Node 识别 CommonJS 的具名导出。
module.exports = { ...require('./nest'), jobStart, frontendBuild, serverStart };
