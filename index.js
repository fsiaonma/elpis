const { jobStart } = require('./dist/job/job');

module.exports = {
	jobStart,
	/**
	 * 编译构建前端工程
	 * @params env 环境变量 local/production
	 */
	frontendBuild(env) {
		if (env === 'local') {
			require('./app/vite/dev.js')();
		} else if (env === 'production') {
			require('./app/vite/prod.js')();
		}
	},

	/**
	 * 启动 elpis 
	 * @params options 项目配置，透传到 Nest bootstrap
	 */
	serverStart(options = {}) {
		return require('./dist/main').bootstrap(options);
	}
}
