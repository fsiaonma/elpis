// 只在这个演示进程中使用临时应用和固定模型。运行时、扫描器和 Skill 均实际执行。
process.env._ENV = 'local';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const {
	jobStart, queryCapability, LangGraphOrchestratorService, observeCapabilityRun, stepsSucceeded,
	createFeedbackCandidates, capabilityReviewId, compareCapabilityRuns
} = require('@fsiaonma/elpis');
const { stock, reads } = require('./src/stock');
const skill = require('./src/stock.skill');

// 按业务约定独立编写。模型脚本和采集器都不从此处读取答案。
const rule = {
	capabilityId: 'stock.read', skill: 'read-stock', expectedResult: { sku: 'A1', available: 7 },
	business: { target: 'A1', scope: 'member-1:north:read', answer: 'A1 库存 7' }
};

function modelFor(reply) {
	return class LocalModel {
		async chat(messages) {
			const last = messages.at(-1);
			if (last.role === 'tool') return { role: 'assistant', content: reply(JSON.parse(last.content)) };
			return { role: 'assistant', content: '', tool_calls: [{
				id: 'read', type: 'function', function: {
					name: 'read-stock', arguments: JSON.stringify({ sku: 'A1', canRead: true, warehouse: 'north' })
				}
			}] };
		}
	};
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

async function verify(ctx, revision, executions) {
	const agentName = 'clerk';
	const { bindings } = queryCapability('stock.read', [stock.definition], ctx, { expectedRevision: revision });
	assert.equal(bindings[0].verification.state, 'matched');
	assert.equal(bindings[0].registration, 'registered');
	assert.deepEqual(bindings[0].agents, [agentName]);
	const runtime = ctx.get(LangGraphOrchestratorService);
	for (const allowed of [false, true]) {
		const previous = reads();
		// 调用者身份由服务端提供，忽略工具参数里的伪造权限。
		const context = { caller: {
			subject: 'member-1', warehouse: 'north', canRead: allowed,
			onRead: record => executions.push({ ...record, revision })
		} };
		const result = await runtime.run(agentName, '查询 A1', { context });
		const trace = await savedTrace(result);
		assert.equal(trace.agentName, agentName);
		assert.doesNotMatch(JSON.stringify(trace), /member-1/);
		const { attempts } = observeCapabilityRun(trace, 'stock.read');
		assert.equal(attempts.length, 1);
		assert.equal(attempts[0].revision, revision);
		assert.equal(attempts[0].implementation, stock.definition.implementation);
		assert.equal(attempts[0].status, allowed ? 'succeeded' : 'failed');
		assert.equal(stepsSucceeded(trace.steps, ['read-stock']), allowed);
		assert.equal(reads() - previous, allowed ? 1 : 0);
		const step = trace.steps.find(item => item.type === 'skill' && item.name === 'read-stock');
		if (allowed) {
			assert.deepEqual(step.result, { sku: 'A1', available: 7 });
			return trace;
		}
		assert.ok(!executions.some(item => item.runId === trace.runId));
		assert.equal(trace.output, revision === 'inventory-v1' ? '已完成' : '未能查询');
	}
}

// 将最小的 Job、Agent 和现有 Skill 装配到一次性目录，不在消费端创建配置和运行数据。
async function deploy(revision, reply, executions) {
	const cwd = process.cwd();
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-stock-'));
	try {
		process.chdir(tmp);
		for (const dir of ['config', 'dist/agents', 'dist/skills', 'dist/jobs']) fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync('config/config.local.js', 'module.exports = {};');
		fs.writeFileSync('config/config.default.js', 'module.exports = {};');
		require(path.resolve('config/config.default.js')).ai = { llm: { default: 'local', models: { local: { use: modelFor(reply) } } } };
		fs.writeFileSync('dist/jobs/check.job.js', "module.exports = { name: 'check', run: ctx => ctx.input(ctx) };");
		fs.writeFileSync('dist/agents/clerk.agent.js', "module.exports = { name: 'clerk', skills: ['read-stock'], tools: [], prompt: '查询库存' };");
		fs.writeFileSync('dist/skills/stock.skill.js', 'module.exports = {};');
		Object.assign(require(path.resolve('dist/skills/stock.skill.js')), skill, {
			capability: { ...skill.capability, revision }
		});
		return await jobStart('check', { input: ctx => verify(ctx, revision, executions), timeoutMs: 10000 });
	} finally {
		process.chdir(cwd);
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}

async function main() {
	const executions = [];
	const before = await deploy('inventory-v1', () => '已完成', executions);
	console.log('stock.read binding matched');
	console.log('stock.read failed -> succeeded');
	const [candidate] = createFeedbackCandidates(before,
		[{ runId: before.runId, source: 'eval', correction: '库存 7' }],
		({ input, correction }) => ({ input, expectedText: correction }));
	// 仅用于演示。生产回放须加载独立审核方已保存的决定和标识。
	const review = {
		candidateId: candidate.id, reviewId: capabilityReviewId(candidate, rule),
		status: 'confirmed', reviewerId: 'simulated-reviewer'
	};
	const after = await deploy('inventory-v2', ({ ok, result }) =>
		ok ? `${result.sku} 库存 ${result.available}` : '未能查询', executions);
	const report = compareCapabilityRuns({ candidate, reviews: [review], rule, before, after, executions });
	assert.equal(report.outcome, 'fixed');
	assert.equal(report.before.verdict, 'answer-mismatch');
	assert.equal(report.after.verdict, 'passed');
	console.log(`stock.read ${report.before.verdict} -> ${report.after.verdict} (${report.outcome})`);
}

main().catch(error => {
	console.error(error);
	process.exitCode = 1;
});
