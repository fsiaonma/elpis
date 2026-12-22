// 由 verify.js 复制到消费端的空目录，确保模块解析不会命中框架开发目录。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const name = '@fsiaonma/elpis';

async function main() {
	const installed = path.resolve('../node_modules', name);
	for (const entry of [name, name + '/nest']) {
		assert.ok(fs.realpathSync(require.resolve(entry)).startsWith(installed + path.sep), entry);
	}
	const nest = require(name + '/nest');
	const root = require(name);
	for (const fn of [root.serverStart, root.frontendBuild, nest.LangGraphOrchestratorService, nest.ToolRegistryService]) {
		assert.equal(typeof fn, 'function');
	}
	if (process.argv[2] === 'baseline' && root.jobStart === undefined) {
		console.log('COMPAT_NO_LEGACY_JOB');
		return;
	}
	assert.equal(typeof root.jobStart, 'function', 'jobStart');
	fs.mkdirSync('config');
	fs.writeFileSync('config/config.default.js', 'module.exports = {};');
	fs.mkdirSync('dist/jobs', { recursive: true });
	fs.writeFileSync('dist/jobs/compat.job.js', `
		const api = require('@fsiaonma/elpis/nest');
		module.exports = {
			name: 'compat',
			run({ get }) {
				if (!get(api.LangGraphOrchestratorService) || !get(api.ToolRegistryService).get('invoke_agent')) {
					throw new Error('Job 运行时装配不完整');
				}
				return 'ready';
			}
		};
	`);
	assert.equal(await root.jobStart('compat'), 'ready');
}

process.exitCode = 1;
main().then(() => { process.exitCode = 0; }, error => console.error(error));
