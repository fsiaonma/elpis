const assert = require('node:assert/strict');
const {
	createFeedbackCandidates, confirmedFeedbackCases, capabilityReviewId, compareCapabilityRuns, observeCapabilityRun, runAssertions
} = require('@fsiaonma/elpis/nest');
const { call, final, createOrchestrator } = require('./_harness');

const id = 'inventory.read';
const name = 'stock';
const implementation = 'app/stock.ts#Stock.get';
const definition = {
	id, purpose: '查询库存', contract: 'sku → count', implementation, skills: [name], privatePrompt: 'fixture-secret'
};
const rule = { capabilityId: id, skill: name, expectedResult: { count: 7 } };
const input = '查库存';
const output = '库存 7';
const success = (revision, result = rule.expectedResult) => ({
	type: 'skill', name, capability: { id, implementation, revision }, result
});
const run = (runId, step) => ({ runId, agentName: 'assistant', input, output, steps: [step] });

function example() {
	const before = run('before', success('v1', { count: 70, internal: 'fixture-secret' }));
	const after = run('after', success('v2'));
	const [candidate] = createFeedbackCandidates(before,
		[{ runId: before.runId, source: 'observe', correction: 'fixture-secret' }],
		() => ({ input, expectedText: output }));
	const review = {
		candidateId: candidate.id, reviewId: capabilityReviewId(candidate, rule),
		reviewerId: 'simulated-reviewer', status: 'confirmed'
	};
	return { before, after, candidate, rule, reviews: [review] };
}

describe('V3-05 能力观察与回归', () => {
	it('真实委派按子运行定位执行错误。绑定只来自服务端，异常、参数和模型伪造字段不进入诊断', async () => {
		const { orchestrator, traces } = createOrchestrator({
			agents: {
				parent: { tools: ['invoke_agent'], script: [call('tool', 'invoke_agent', { agent: 'child' }), final(output)] },
				child: { skills: [name], script: [call('skill', name, { capability: { id: 'fake' }, secret: 'fixture-secret' }), final(output)] }
			},
			tools: [{ name: 'invoke_agent', execute: ({ agent }) => orchestrator.invokeDelegatedAgent(agent, input) }],
			skills: [{ name, capability: { definition, revision: 'v1' }, execute() { throw Error('fixture-secret'); } }]
		});
		const result = await orchestrator.run('parent', input);
		const trace = traces[result.runId];
		const delegation = trace.steps.find(step => step.type === 'delegation');
		const step = delegation.steps.find(s => s.type === 'skill');
		assert.deepEqual(step.capability, { id, implementation, revision: 'v1' });
		const read = observeCapabilityRun(trace, id);
		assert.equal(read.runId, result.runId);
		assert.equal(read.attempts.length, 1);
		const attempt = read.attempts[0];
		assert.equal(attempt.runId, delegation.childRunId);
		assert.equal(attempt.agentName, 'child');
		assert.equal(attempt.status, 'failed');
		assert.equal(attempt.errorCode, 'SKILL_ERROR');
		assert.equal(attempt.implementation, implementation);
		assert.deepEqual(attempt.path, [trace.steps.indexOf(delegation), delegation.steps.indexOf(step)]);
		assert.equal(observeCapabilityRun(traces[delegation.childRunId], id).attempts[0].revision, 'v1');
		assert.doesNotMatch(JSON.stringify(read), /fixture-secret|privatePrompt|库存|fake/);
	});

	it('同名 Tool、计划、无绑定的历史记录、未知错误以及缺少运行 ID 的委派都不能补造证据', () => {
		const step = success('v1');
		for (const other of [
			{ ...step, type: 'plan' }, { ...step, type: 'tool' }, { ...step, capability: undefined },
			{ ...step, error: { code: 'SKILL_NOT_FOUND' } }, { ...step, error: { code: 'private-error' } },
			{ ...step, capability: { ...step.capability, revision: {} } }, { ...step, capability: { ...step.capability, id: 'other' } },
			{ type: 'delegation', agent: 'x', steps: [step] }
		]) assert.deepEqual(observeCapabilityRun(run('r', other), id).attempts, []);
	});

	it('未选择记录、声明与 Skill 不符或版本非法时仍正常执行，保留原始步骤格式', async () => {
		for (const capability of [undefined, { definition: { ...definition, skills: ['another'] }, revision: 'v1' },
			{ definition, revision: 'private secret' }, { definition: { ...definition, implementation: '/private/source' }, revision: 'v1' }]) {
			const { orchestrator } = createOrchestrator({
				agents: { main: { skills: [name], script: [call('skill', name, { capability: success('v1').capability }), final(output)] } },
				skills: [{ name, capability, execute: async () => 7 }]
			});
			const result = await orchestrator.run('main', input);
			const step = result.steps.find(s => s.type === 'skill');
			assert.equal(step.result, 7);
			assert.equal('capability' in step, false);
		}
	});

	it('未注册或参数被拒绝时不记录绑定，实际调用采用分派时版本', async () => {
		const capability = { definition, revision: 'v1' };
		const { orchestrator, traces } = createOrchestrator({
			guardrail: { validateArguments: true },
			agents: { main: { skills: [name, 'missing'], script: [
				call('skill', 'missing', {}), call('skill', name, {}), call('skill', name, { sku: 1 }), final(output)
			] } },
			skills: [{
				name, capability, inputSchema: { type: 'object', required: ['sku'] },
				async execute() { capability.revision = 'v2'; return { count: 7 }; }
			}]
		});
		const result = await orchestrator.run('main', input);
		const rejected = result.steps.filter(s => s.error);
		assert.deepEqual(rejected.map(s => s.error.code), ['SKILL_NOT_FOUND', 'GUARDRAIL_BLOCKED']);
		assert.ok(rejected.every(s => !('capability' in s)));
		assert.deepEqual(observeCapabilityRun(traces[result.runId], id).attempts.map(a => a.revision), ['v1']);
	});

	it('执行和回答都通过时仍可检出业务错误，比较不改变失败材料，也不返回正文', () => {
		const data = example();
		const original = JSON.stringify(data);
		assert.equal(runAssertions(data.before, { stepsSucceeded: [name], outputContainsAny: [output] }).pass, true);
		const result = compareCapabilityRuns(data);
		assert.equal(result.outcome, 'fixed');
		assert.equal(result.before.verdict, 'result-mismatch');
		assert.equal(result.after.verdict, 'passed');
		assert.equal(result.before.attempt.runId, data.before.runId);
		assert.equal(result.reviewId, data.reviews[0].reviewId);
		assert.doesNotMatch(JSON.stringify(result), /fixture-secret|库存|count|reviewer/);
		assert.equal(JSON.stringify(data), original);
	});

	it('未审、旧审核、拒绝、冲突、篡改样本或业务预期均不产生正式结果', () => {
		const data = example();
		const [review] = data.reviews;
		const reject = { ...review, status: 'rejected' };
		for (const overrides of [
			{ reviews: undefined }, { reviews: [] }, { reviews: [{ ...review, reviewId: undefined }] }, { reviews: [reject] },
			{ reviews: [review, reject] }, { reviews: [{ ...review, reviewerId: ' ' }] },
			{ candidate: { ...data.candidate, example: { input, expectedText: 'changed' } } },
			{ rule: { ...rule, expectedResult: { count: 70 } } }, { rule: { ...rule, skill: 'different' } }
		]) assert.deepEqual(compareCapabilityRuns({ ...data, ...overrides }), { outcome: 'not-reviewed' });
	});

	it('审核时就拒绝内容与 ID 不匹配的候选和有损的 JSON，比较时不采信变更的审核对象', () => {
		const data = example();
		const altered = { ...data.candidate, example: { input, expectedText: 'fixture-secret' } };
		assert.throws(() => capabilityReviewId(altered, rule), /Invalid feedback candidate/);
		for (const expectedResult of [undefined, { count: NaN }, { value: undefined }, new Date(), 1n]) {
			assert.throws(() => capabilityReviewId(data.candidate, { ...rule, expectedResult }), /Invalid capability/);
			assert.deepEqual(compareCapabilityRuns({ ...data, rule: { ...rule, expectedResult } }), { outcome: 'not-reviewed' });
		}
		let reads = 0;
		const stale = {
			...data.reviews[0], reviewId: 'old',
			get candidateId() { return ++reads === 1 ? data.candidate.id : 'other'; }
		};
		assert.deepEqual(compareCapabilityRuns({ ...data, reviews: [stale] }), { outcome: 'not-reviewed' });
	});

	it('沿用旧反馈导出边界，未确认的其他候选不读取正文', () => {
		const data = example();
		const other = { ...data.candidate, id: 'other', example: { get input() { throw Error('fixture-secret'); } } };
		assert.equal(confirmedFeedbackCases([other, data.candidate], data.reviews).length, 1);
		assert.deepEqual(compareCapabilityRuns({ ...data, candidate: other }), { outcome: 'not-reviewed' });
	});

	it('角色、运行、输入或版本错配不能判作修复。旧记录、重试和缺失终态必须保留不确定性', () => {
		const data = example();
		const step = success('v2');
		for (const override of [
			{ agentName: 'other' }, { input: 'other' }, { runId: 'before' }, { output: undefined },
			{ steps: [success('v1')] }, { steps: [{ ...step, capability: undefined }] },
			{ steps: [step, step] }, { steps: [] }, { steps: [{ ...step, name: 'other' }] },
			{ steps: [{ ...step, result: undefined }] }, { steps: [{ ...step, capability: undefined }, step] },
			{ steps: [{ type: 'delegation', childRunId: 'child', agent: 'other', steps: [step] }] }
		]) assert.equal(compareCapabilityRuns({ ...data, after: { ...data.after, ...override } }).outcome, 'incomparable');
		assert.equal(compareCapabilityRuns({ ...data, before: { ...data.before, runId: 'wrong' } }).outcome, 'incomparable');
		assert.equal(observeCapabilityRun({ ...data.after, steps: [step, step] }, id).attempts.length, 2);
	});

	it('同一份业务预期区分回答错误、执行错误、退化和持续失败', () => {
		const data = example();
		const before = run('before', success('v1'));
		const after = { ...data.after, output: '错误的回答' };
		assert.equal(compareCapabilityRuns({ ...data, before }).outcome, 'still-passed');
		assert.equal(compareCapabilityRuns({ ...data, after }).outcome, 'still-failed');
		const regressed = compareCapabilityRuns({ ...data, before, after });
		assert.equal(regressed.outcome, 'regression');
		assert.equal(regressed.after.verdict, 'answer-mismatch');
		const failed = run('after', { ...success('v2'), result: undefined, error: { code: 'SKILL_ERROR', message: 'fixture-secret' } });
		const report = compareCapabilityRuns({ ...data, before, after: failed });
		assert.equal(report.after.verdict, 'execution-failed');
		assert.doesNotMatch(JSON.stringify(report), /fixture-secret/);
	});
});
