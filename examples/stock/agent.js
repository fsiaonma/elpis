// 只在这个演示进程中使用临时应用和固定模型。运行时、扫描器和 Skill 均实际执行。
process.env._ENV = 'local';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { jobStart, queryCapability, LangGraphOrchestratorService, observeCapabilityRun, stepsSucceeded } = require('@fsiaonma/elpis');
const { stock, reads } = require('./src/stock');

class LocalModel {
	async chat(messages) {
		if (messages.at(-1).role === 'tool') return { role: 'assistant', content: '已完成' };
		return { role: 'assistant', content: '', tool_calls: [{
			id: 'read', type: 'function', function: {
				name: 'read-stock', arguments: JSON.stringify({ sku: 'A1', canRead: true, warehouse: 'north' })
			}
		}] };
	}
}

// 默认文件存储异步写入。等待对应的最终输出，再核验该次运行。
async function savedTrace({ runId, output }) {
	const file = path.join('.elpis', 'trace', runId + '.json');
	const deadline = Date.now() + 3000;
	while (Date.now() < deadline) {
		if (fs.existsSync(file)) {
			const trace = JSON.parse(fs.readFileSync(file, 'utf8'));
			if (trace.runId === runId && trace.output === output) return trace;
		}
		await delay(10);
	}
	throw new Error('Missing final trace');
}

async function verify(ctx) {
	const agentName = 'clerk';
	const { bindings } = queryCapability('stock.read', [stock.definition], ctx);
	assert.equal(bindings[0].registration, 'registered');
	assert.deepEqual(bindings[0].agents, [agentName]);
	const runtime = ctx.get(LangGraphOrchestratorService);
	for (const allowed of [false, true]) {
		// 调用者身份由服务端提供，忽略工具参数里的伪造权限。
		const context = { caller: { warehouse: 'north', canRead: allowed } };
		const result = await runtime.run(agentName, '查询 A1', { context });
		assert.equal(result.output, '已完成');
		const trace = await savedTrace(result);
		assert.equal(trace.agentName, agentName);
		const { attempts } = observeCapabilityRun(trace, 'stock.read');
		assert.equal(attempts.length, 1);
		assert.equal(attempts[0].revision, 'inventory-v1');
		assert.equal(attempts[0].status, allowed ? 'succeeded' : 'failed');
		assert.equal(stepsSucceeded(trace.steps, ['read-stock']), allowed);
		assert.equal(reads(), allowed ? 1 : 0);
		const step = trace.steps.find(item => item.type === 'skill' && item.name === 'read-stock');
		if (allowed) assert.deepEqual(step.result, { sku: 'A1', available: 7 });
	}
}

// 将最小的 Job、Agent 和现有 Skill 装配到一次性目录，不在消费端创建配置和运行数据。
async function main() {
	const cwd = process.cwd();
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-stock-'));
	try {
		process.chdir(tmp);
		for (const dir of ['config', 'dist/agents', 'dist/skills', 'dist/jobs']) fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync('config/config.local.js', 'module.exports = {};');
		fs.writeFileSync('config/config.default.js', 'module.exports = {};');
		require(path.resolve('config/config.default.js')).ai = { llm: { default: 'local', models: { local: { use: LocalModel } } } };
		fs.writeFileSync('dist/jobs/check.job.js', "module.exports = { name: 'check', run: ctx => ctx.input(ctx) };");
		fs.writeFileSync('dist/agents/clerk.agent.js', "module.exports = { name: 'clerk', skills: ['read-stock'], tools: [], prompt: '查询库存' };");
		fs.writeFileSync('dist/skills/stock.skill.js', 'module.exports = require(' + JSON.stringify(require.resolve('./src/stock.skill')) + ');');
		await jobStart('check', { input: verify, timeoutMs: 10000 });
		console.log('stock.read failed -> succeeded');
	} finally {
		process.chdir(cwd);
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}

main().catch(error => {
	console.error(error);
	process.exitCode = 1;
});
