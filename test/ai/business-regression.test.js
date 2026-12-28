const assert = require('node:assert/strict');
const {
	capabilityReviewId, compareCapabilityRuns, createFeedbackCandidates, confirmedFeedbackCases, runAssertions
} = require('@fsiaonma/elpis/nest');

const input = '查询 A1';
const agentName = 'clerk';
const capabilityId = 'stock.read';
const skill = 'read-stock';
const implementation = 'src/stock.js#stock';
const legacy = { capabilityId, skill, expectedResult: { available: 7 } };
const business = { target: 'A1', scope: 'north-member-1', answer: 'A1 库存 7' };
const rule = { ...legacy, business };

function sample(standard = rule) {
	function run(runId, revision, available) {
		return {
			runId, agentName, input, output: business.answer,
			steps: [{
				type: 'skill', name: skill, args: { sku: 'A1', scope: business.scope },
				capability: { id: capabilityId, revision, implementation }, result: { available }
			}]
		};
	}
	const before = run('old', 'v1', 70);
	const after = run('new', 'v2', 7);
	const [candidate] = createFeedbackCandidates(before, [{ runId: 'old', source: 'eval', correction: '库存 7' }],
		({ input, correction }) => ({ input, expectedText: correction }));
	const review = {
		candidateId: candidate.id, reviewId: capabilityReviewId(candidate, standard),
		status: 'confirmed', reviewerId: 'simulated-reviewer'
	};
	const executions = [ { runId: 'old', revision: 'v1' }, { runId: 'new', revision: 'v2' } ].map(item =>
		({ ...item, capabilityId, target: 'A1', scope: 'north-member-1' }));
	return { candidate, reviews: [review], rule: standard, before, after, ...(standard.business ? { executions } : {}) };
}

describe('V3-10 独立业务验收', () => {
	it('保留旧审核标识、回答片段导出和旧比较结构', () => {
		const data = sample(legacy);
		assert.equal(data.reviews[0].reviewId, 'review-a93613914999f013eeaea0359c83951325a0398619eb62727f369bd78154fd79');
		data.after.output = '不是 A1 库存 7';
		const [approved] = confirmedFeedbackCases([data.candidate], data.reviews);
		assert.deepEqual(approved.assert, { outputContainsAny: ['库存 7'] });
		assert.equal(runAssertions(data.after, approved.assert).pass, true);
		const result = compareCapabilityRuns(data);
		assert.equal(result.outcome, 'fixed');
		assert.deepEqual(Object.keys(result.after).sort(), ['answerMatches', 'attempt', 'resultMatches', 'verdict']);
	});

	it('请求 A1、正确结果和回答都不能替代实际访问的对象与身份范围', () => {
		for (const [key, value] of [['target', 'B9'], ['scope', 'north-admin'], ['scope', 'south-member-1']]) {
			const data = sample();
			data.executions[1][key] = value;
			const original = JSON.stringify(data);
			const result = compareCapabilityRuns(data);
			assert.equal(result.outcome, 'still-failed', key);
			assert.equal(result.after.verdict, key + '-mismatch');
			assert.equal(result.after.targetMatches, key !== 'target');
			assert.equal(result.after.scopeMatches, key !== 'scope');
			assert.equal(result.after.answerMatches, true);
			assert.equal(result.after.resultMatches, true);
			assert.doesNotMatch(JSON.stringify(result), /B9|A1|admin|member|库存|available|reviewer/);
			assert.equal(JSON.stringify(data), original);
		}
	});

	it('严格回答逐字核实，拒绝否定、数字前缀、额外说明和缺字', () => {
		for (const output of ['并非 A1 库存 7', 'A1 库存 70', 'A1 库存 7，实际为 0', '库存 7', '']) {
			const data = sample();
			data.after.output = output;
			const result = compareCapabilityRuns(data);
			assert.equal(result.outcome, 'still-failed', output);
			assert.equal(result.after.verdict, 'answer-mismatch');
			assert.equal(result.after.answerMatches, false);
		}
	});

	it('三项严格预期均绑定同一审核，拒绝旧审核、降级、冲突、自批和不完整规则', () => {
		const data = sample();
		const old = sample(legacy);
		assert.notEqual(data.reviews[0].reviewId, old.reviews[0].reviewId);
		for (const fields of [{ target: 'B9' }, { scope: 'admin' }, { answer: '库存 7' }]) {
			const changed = { ...rule, business: { ...business, ...fields } };
			assert.deepEqual(compareCapabilityRuns({ ...data, rule: changed }), { outcome: 'not-reviewed' });
		}
		for (const invalid of [null, undefined, {}, { ...business, answer: ' ' }, { ...business, scope: [] }, { ...business, target: 7 }]) {
			const bad = { ...rule, business: invalid };
			assert.throws(() => capabilityReviewId(data.candidate, bad), /Invalid capability/);
			assert.equal(compareCapabilityRuns({ ...data, rule: bad }).outcome, 'not-reviewed');
		}
		const denied = { ...data.reviews[0], status: 'rejected' };
		for (const overrides of [
			{ reviews: old.reviews }, { rule: legacy, executions: undefined }, { reviews: [...data.reviews, denied] },
			{ reviews: [], candidate: { ...data.candidate, reviews: data.reviews } }
		]) assert.deepEqual(compareCapabilityRuns({ ...data, ...overrides }), { outcome: 'not-reviewed' });
		assert.equal(compareCapabilityRuns({ ...old, executions: data.executions }).outcome, 'incomparable');
	});

	it('缺少、重复、错运行、错能力、错版本或无效的取数记录不能用 Trace 和模型参数补齐', () => {
		const data = sample();
		const [first, second] = data.executions;
		data.after.executions = data.executions;
		data.after.steps[0].execution = second;
		for (const executions of [
			undefined, null, [], [first], [second], [first, second, second], [first, { ...second, target: 'B9' }, second],
			...[{ runId: 'child' }, { revision: 'other' }, { capabilityId: 'other' }, { target: '' }, { scope: ' ' },
				{ scope: undefined }, { target: {} }].map(change => [first, { ...second, ...change }])
		]) assert.deepEqual(compareCapabilityRuns({ ...data, executions }), { outcome: 'incomparable' });
	});

	it('同一条可变记录不能同时证明两轮访问，无法归属的残缺记录和读取异常不泄露正文', () => {
		const data = sample();
		const [first, second] = data.executions;
		let reads = 0;
		const reused = {
			...first,
			get runId() { return ++reads === 1 ? 'old' : 'new'; },
			get revision() { return reads === 1 ? 'v1' : 'v2'; }
		};
		for (const executions of [
			[reused], [first, second, { runId: 'new' }],
			[first, { ...second, get scope() { throw Error('private-error'); } }]
		]) assert.deepEqual(compareCapabilityRuns({ ...data, executions }), { outcome: 'incomparable' });
	});

	it('禁止任挑一次重试、别名或委派，独立且完整的无关调用不干扰验收', () => {
		const data = sample();
		const [step] = data.after.steps;
		const child = { type: 'delegation', childRunId: 'child', agent: 'other', status: 'done', steps: [step] };
		for (const steps of [
			[step, step], [step, { ...step, name: 'alias' }], [step, { ...step, capability: undefined }],
			[child], [step, child], [step, { ...child, steps: [{ ...step, capability: undefined }] }],
			[step, { ...child, steps: [{ ...child, childRunId: 'nested' }] }],
			[step, { ...child, steps: undefined }], [step, { ...child, steps: [], childRunId: 'new' }],
			[step, { ...child, steps: [], childRunId: 'old' }],
			[step, { ...child, steps: [] }, child], [step, { ...child, status: 'running', steps: [] }]
		]) assert.deepEqual(compareCapabilityRuns({ ...data, after: { ...data.after, steps } }), { outcome: 'incomparable' });
		const other = { type: 'tool', name: skill };
		const steps = [other, { ...child, steps: [other] }, step];
		const ok = compareCapabilityRuns({ ...data, after: { ...data.after, steps } });
		assert.equal(ok.outcome, 'fixed');
		assert.deepEqual(ok.after.attempt.path, [2]);
	});

	it('区分修复、稳定、回退与执行失败，运行、输入、终态或部署不可比时停止', () => {
		const data = sample();
		assert.equal(compareCapabilityRuns(data).outcome, 'fixed');
		const [step] = data.after.steps;
		for (const change of [
			{ runId: 'old' }, { input: '另一个问题' }, { agentName: 'other' }, { output: undefined },
			{ steps: [{ ...step, result: undefined }] }, { steps: [{ ...step, capability: undefined }] }
		]) assert.equal(compareCapabilityRuns({ ...data, after: { ...data.after, ...change } }).outcome, 'incomparable');
		step.capability.revision = data.executions[1].revision = 'v1';
		assert.equal(compareCapabilityRuns(data).outcome, 'incomparable');
		step.capability.revision = data.executions[1].revision = 'v2';
		data.before.steps[0].result = { available: 7 };
		assert.equal(compareCapabilityRuns(data).outcome, 'still-passed');
		step.result = { available: 7, internal: 42 };
		assert.equal(compareCapabilityRuns(data).after.verdict, 'result-mismatch');
		delete step.result;
		step.error = { code: 'SKILL_ERROR', message: 'private-error' };
		const failed = compareCapabilityRuns(data);
		assert.equal(failed.outcome, 'regression');
		assert.equal(failed.after.verdict, 'execution-failed');
		assert.equal(failed.after.resultMatches, null);
		assert.doesNotMatch(JSON.stringify(failed), /private-error/);
	});
});
