// 只在这个演示进程中使用临时应用和固定模型。运行时、扫描器和 Skill 均实际执行。
process.env._ENV = 'local';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
	jobStart, queryCapability, TraceService, LangGraphOrchestratorService, observeCapabilityRun, stepsSucceeded,
	createFeedbackCandidates, capabilityReviewId, compareCapabilityRuns, confirmDeliveryRepair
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

// 在受信的 Job 内核实最终写入，再按同一运行读取证据。
async function savedTrace(ctx, { runId, output }) {
	const traces = ctx.get(TraceService);
	assert.deepEqual(await traces.flush(runId), { execution: 'completed', persistence: 'saved' });
	const trace = await traces.load(runId);
	assert.equal(trace.runId, runId);
	assert.equal(trace.output, output);
	return trace;
}

async function verify(ctx, revision, executions, inspect) {
	const agentName = 'clerk';
	const view = queryCapability('stock.read', [stock.definition], ctx, { expectedRevision: revision });
	const { bindings } = view;
	assert.equal(bindings[0].verification.state, 'matched');
	assert.equal(bindings[0].registration, 'registered');
	assert.deepEqual(bindings[0].agents, [agentName]);
	const runtime = ctx.get(LangGraphOrchestratorService);
	let deniedReads;
	for (const allowed of [false, true]) {
		const previous = reads();
		// 调用者身份由服务端提供，忽略工具参数里的伪造权限。
		const context = { caller: {
			subject: 'member-1', warehouse: 'north', canRead: allowed,
			onRead: record => executions.push({ ...record, revision })
		} };
		const startedAt = Date.now();
		const result = await runtime.run(agentName, '查询 A1', { context });
		const trace = await savedTrace(ctx, result);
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
			const incident = inspect && await inspect({ traces: ctx.get(TraceService), trace, revision,
				subject: context.caller.subject, ms: Date.now() - startedAt, reads: reads() - previous });
			return { trace, view, deniedReads, reads: reads() - previous, result: step.result, incident };
		}
		deniedReads = reads() - previous;
		assert.ok(!executions.some(item => item.runId === trace.runId));
		assert.equal(trace.output, revision === 'inventory-v1' ? '已完成' : '未能查询');
	}
}

// 将最小的 Job、Agent 和现有 Skill 装配到一次性目录，不在消费端创建配置和运行数据。
async function deploy(revision, reply, executions, inspect) {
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
		return await jobStart('check', { input: ctx => verify(ctx, revision, executions, inspect), timeoutMs: 10000 });
	} finally {
		process.chdir(cwd);
		fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
	}
}

async function main() {
	const executions = [];
	const { trace: before } = await deploy('inventory-v1', () => '已完成', executions);
	console.log('stock.read binding matched');
	console.log('stock.read trace saved');
	console.log('stock.read failed -> succeeded');
	const [candidate] = createFeedbackCandidates(before,
		[{ runId: before.runId, source: 'eval', correction: '库存 7' }],
		({ input, correction }) => ({ input, expectedText: correction }));
	// 仅用于演示。生产回放须加载独立审核方已保存的决定和标识。
	const review = {
		candidateId: candidate.id, reviewId: capabilityReviewId(candidate, rule),
		status: 'confirmed', reviewerId: 'simulated-reviewer'
	};
	const { trace: after, deniedReads } = await checkCandidate(executions);
	const pair = { candidate, reviews: [review], rule, before, after, executions };
	const report = compareCapabilityRuns(pair);
	assert.equal(report.outcome, 'fixed');
	assert.equal(report.before.verdict, 'answer-mismatch');
	assert.equal(report.after.verdict, 'passed');
	// 只读合成能力无写入和通知渠道。单独运行相邻对象，拒绝记录取自本次 Job。
	const adjacent = await stock.invoke({ sku: 'A2' }, { warehouse: 'north', canRead: true })
		.then(() => 'unexpected', error => error.code);
	const revision = 'inventory-v2';
	const repair = confirmDeliveryRepair({
		...pair, baseline: 'inventory-v1', revision, authorized: true, remaining: 1, author: 'fixture',
		adjacent: { target: 'A2', revision, expected: 'CAPABILITY_NO_RESULT', actual: adjacent },
		denied: { revision, outcome: 'forbidden', reads: deniedReads, writes: 0, notifications: 0 }
	});
	assert.equal(repair.state, 'verified');
	console.log('stock.read repair verified (simulated review)');
	console.log(`stock.read ${report.before.verdict} -> ${report.after.verdict} (${report.outcome})`);
}

function checkCandidate(executions, inspect) {
	return deploy('inventory-v2', ({ ok, result }) =>
		ok ? `${result.sku} 库存 ${result.available}` : '未能查询', executions, inspect);
}

module.exports = { checkCandidate };
if (require.main === module) main().catch(error => {
	console.error(error);
	process.exitCode = 1;
});
