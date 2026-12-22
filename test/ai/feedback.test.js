const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { createFeedbackCandidates, confirmedFeedbackCases, runAssertions } = require('@fsiaonma/elpis/nest');
const { call, final, createOrchestrator } = require('./_harness');

const trace = {
	runId: 'run-1', agentName: 'support', input: { question: '退货期限？', email: 'private@example.org' },
	output: 'private answer', steps: [ { type: 'tool', args: { token: 'private-token' } } ]
};
const feedback = { runId: 'run-1', source: 'user', correction: '签收后 7 天，订单 private-42' };
const example = { input: '退货期限？', expectedText: '签收后 7 天' };

function redact({ input, correction }) {
	return { input: input.question, expectedText: correction.split('，')[0] };
}

function review(candidate, status = 'confirmed') {
	return { candidateId: candidate.id, reviewerId: 'reviewer-1', status };
}

describe('T05 Trace 反馈与回归用例', function() {
	it('现有输出断言能区分错误回答和修正回答', () => {
		const spec = { outputContainsAny: [ example.expectedText ] };
		assert.equal(runAssertions(trace, spec).pass, false);
		assert.equal(runAssertions({ ...trace, output: '退货期限为签收后 7 天' }, spec).pass, true);
	});

	it('失败 Trace 经脱敏、去重、独立确认后可用现有 Eval 重放', async () => {
		const { orchestrator, traces } = createOrchestrator({
			agents: { support: { tools: [ 'lookup' ], script: [
				call('tool', 'lookup', { token: 'private-token' }), final('30 天，private answer'),
				final('退货期限为签收后 7 天')
			] } },
			tools: [ { name: 'lookup', execute: async () => { throw Error('private error'); } } ]
		});
		const failed = await orchestrator.run('support', trace.input);
		const stored = JSON.parse(JSON.stringify(traces[failed.runId]));
		assert.ok(stored.steps.some(step => step.error?.code === 'TOOL_ERROR'));
		const candidates = createFeedbackCandidates(stored, [
			{ ...feedback, runId: failed.runId }, { ...feedback, runId: failed.runId, source: 'observe' }
		], redact);
		assert.equal(candidates.length, 1);
		const [ candidate ] = candidates;
		assert.deepEqual(candidate, {
			id: candidate.id, runId: failed.runId, agentName: 'support',
			sources: [ 'user', 'observe' ], status: 'pending', example
		});
		assert.deepEqual(confirmedFeedbackCases(candidates), []);
		const cases = confirmedFeedbackCases(JSON.parse(JSON.stringify(candidates)), [ review(candidate) ]);
		assert.deepEqual(cases, [ {
			id: candidate.id, agent: 'support', input: example.input, assert: { outputContainsAny: [ example.expectedText ] }
		} ]);
		assert.equal(JSON.stringify([ candidates, cases ]).includes('private'), false);
		assert.equal(runAssertions(stored, cases[0].assert).pass, false);
		const replay = await orchestrator.run(cases[0].agent, cases[0].input);
		assert.deepEqual(runAssertions(replay, cases[0].assert), { pass: true });
	});

	it('仅保留允许的字段，脱敏函数可丢弃样本，原记录保持不变', () => {
		const before = JSON.stringify([ trace, feedback ]);
		const [ candidate ] = createFeedbackCandidates(trace, [
			{ ...feedback, author: 'private-author', status: 'confirmed' }
		], fields => {
			assert.deepEqual(Object.keys(fields).sort(), [ 'correction', 'input' ]);
			delete fields.input.email;
			return { ...redact(fields), raw: 'private-raw' };
		});
		assert.deepEqual(candidate.example, example);
		assert.equal(candidate.status, 'pending');
		assert.equal(JSON.stringify(candidate).includes('private'), false);
		assert.deepEqual(createFeedbackCandidates(trace, [ feedback ], () => null), []);
		assert.equal(JSON.stringify([ trace, feedback ]), before);
	});

	it('不默认复制原文，不把脱敏异常中的敏感内容带入诊断', () => {
		for (const policy of [
			undefined,
			() => ({}),
			() => ({ ...example, input: ' ' }),
			() => ({ ...example, expectedText: '' }),
			() => ({ ...example, input: trace.input }),
			() => { throw Error('private report'); },
			() => ({ get input() { throw Error('private report'); } })
		]) {
			assert.throws(() => createFeedbackCandidates(trace, [ feedback ], policy),
				err => /redact/i.test(err.message) && !err.message.includes('private'));
		}
	});

	it('拒绝空标识、父子运行串联、未知来源和空纠错，不把错误数据交给脱敏函数', () => {
		let calls = 0;
		const policy = () => { calls++; return example; };
		for (const [ run, item ] of [
			[ { ...trace, runId: '' }, { ...feedback, runId: '' } ],
			[ { ...trace, agentName: undefined }, feedback ],
			[ { ...trace, steps: [ { type: 'delegation', childRunId: 'child' } ] }, { ...feedback, runId: 'child' } ],
			[ trace, { ...feedback, source: 'private-name' } ],
			[ trace, { ...feedback, correction: ' ' } ]
		]) {
			assert.throws(() => createFeedbackCandidates(run, [ item ], policy), /runId|agentName|source|correction/);
		}
		assert.equal(calls, 0);
	});

	it('误传异步脱敏函数时同步拒绝，迟到的异常不泄露或中断进程', () => {
		// 在独立进程以严格模式检查，避免未处理的拒绝被测试运行器截获。
		const child = spawnSync(process.execPath, [ '--unhandled-rejections=strict', '-e', `
			const assert = require('node:assert/strict');
			const { createFeedbackCandidates } = require('@fsiaonma/elpis/nest');
			const trace = { runId: 'r', agentName: 'support', steps: [], input: 'private-sample' };
			const items = [ { runId: 'r', source: 'user', correction: 'fixed' } ];
			const redact = async ({ input }) => {
				await new Promise(resolve => setImmediate(resolve));
				throw new Error(input);
			};
			assert.throws(() => createFeedbackCandidates(trace, items, redact),
				err => /redact/i.test(err.message) && !err.message.includes('private-sample'));
		` ], { cwd: path.resolve(__dirname, '../..'), encoding: 'utf8' });
		assert.equal(child.status, 0, '异步脱敏失败不应触发未处理拒绝');
		assert.ok(!child.stderr.includes('private-sample'));
	});

	it('返回 Promise 的脱敏函数即使附带样本字段也不能产生候选', () => {
		const result = Object.assign(Promise.resolve(null), example);
		assert.throws(() => createFeedbackCandidates(trace, [ feedback ], () => result), /redact/i);
	});

	it('共享内存视图不能使脱敏函数改写原 Trace，普通视图仍可编辑副本', () => {
		const shared = new Uint8Array(new SharedArrayBuffer(1));
		const ordinary = new Uint8Array([ 42 ]);
		shared[0] = 42;
		let calls = 0;
		function convert(bytes) {
			return createFeedbackCandidates({ ...trace, input: { bytes } }, [ feedback ], ({ input }) => {
				calls++;
				input.bytes[0] = 0;
				return example;
			});
		}
		assert.equal(convert(ordinary).length, 1);
		assert.equal(ordinary[0], 42);
		assert.throws(() => convert(shared), /redact/i);
		assert.equal(shared[0], 42);
		assert.equal(calls, 1);
	});

	it('脱敏输入保留 Blob、循环引用和集合，集合中的共享内存同样拒绝', () => {
		const input = { data: new Map([ [ 'document', new Blob([ 'abc' ]) ] ]) };
		input.self = input;
		let copy;
		createFeedbackCandidates({ ...trace, input }, [ feedback ], fields => { copy = fields.input; return null; });
		assert.notEqual(copy, input);
		assert.equal(copy.self, copy);
		assert.ok(copy.data.get('document') instanceof Blob);
		input.data.set('shared', new Set([ new SharedArrayBuffer(1) ]));
		assert.throws(() => createFeedbackCandidates({ ...trace, input }, [ feedback ], () => null), /redact/i);
		const memory = new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true });
		assert.throws(() => createFeedbackCandidates({ ...trace, input: memory }, [ feedback ], () => null), /redact/i);
	});

	it('按脱敏内容合并重复来源，区分不同纠错、输入和运行，重复导出无重复用例', () => {
		const items = [ feedback, feedback, { ...feedback, source: 'eval', correction: '签收后 7 天，另一订单' },
			{ ...feedback, correction: '签收后 14 天' } ];
		const batch = createFeedbackCandidates(trace, items, redact);
		assert.equal(batch.length, 2);
		assert.deepEqual(batch[0].sources, [ 'user', 'eval' ]);
		const [ duplicate ] = createFeedbackCandidates(trace, [ items[2] ], redact);
		assert.equal(duplicate.id, batch[0].id);
		const [ changed ] = createFeedbackCandidates(trace, [ feedback ], () => ({ ...example, input: '换货期限？' }));
		const [ other ] = createFeedbackCandidates({ ...trace, runId: 'child' }, [ { ...feedback, runId: 'child' } ], redact);
		assert.equal(new Set([ ...batch, changed, other ].map(c => c.id)).size, 4);
		const approval = review(batch[0]);
		const cases = confirmedFeedbackCases([ ...batch, duplicate, changed, other ], [ approval, approval ]);
		assert.deepEqual(cases.map(c => c.id), [ batch[0].id ]);
	});

	it('候选自报确认、拒绝、缺少审核人、状态冲突及无关审核均不能进入正式用例', () => {
		const [ candidate ] = createFeedbackCandidates(trace, [ feedback ], redact);
		const yes = review(candidate);
		const no = review(candidate, 'rejected');
		for (const decisions of [
			[], [ no ], [ { ...yes, reviewerId: ' ' } ], [ { ...yes, candidateId: 'other' } ],
			[ { ...yes, status: 'unknown' } ], [ yes, no ], [ no, yes ]
		]) {
			assert.deepEqual(confirmedFeedbackCases([ candidate ], decisions), []);
		}
		assert.deepEqual(confirmedFeedbackCases([ { ...candidate, status: 'confirmed', reviewerId: 'self' } ]), []);
		assert.equal(candidate.status, 'pending');
	});

	it('确认绑定原样本，篡改回放内容或关联字段不能复用旧确认', () => {
		const [ candidate ] = createFeedbackCandidates(trace, [ feedback ], redact);
		for (const change of [
			{ runId: 'other' }, { agentName: 'other' }, { example: null },
			{ example: { ...example, input: 'other' } }, { example: { ...example, expectedText: 'other' } }
		]) {
			assert.deepEqual(confirmedFeedbackCases([ { ...candidate, ...change } ], [ review(candidate) ]), []);
		}
	});

	it('独立确认不能让状态异常或来源损坏的候选进入回归集', () => {
		const [ candidate ] = createFeedbackCandidates(trace, [ feedback ], redact);
		for (const change of [
			{ status: 'rejected' }, { status: 'confirmed' }, { status: undefined },
			{ sources: null }, { sources: [] }, { sources: new Array(1) }, { sources: 'user' }, { sources: [ 'user', 'unknown' ] }
		]) {
			assert.deepEqual(confirmedFeedbackCases([ { ...candidate, ...change } ], [ review(candidate) ]), []);
		}
		const updated = { ...candidate, sources: [ 'observe', 'user' ] };
		assert.equal(confirmedFeedbackCases([ updated ], [ review(candidate) ]).length, 1);
	});

	it('批内空记录不妨碍独立导出，带 ID 的无效审核仍然阻止对应候选', () => {
		const [ first, second ] = createFeedbackCandidates(trace, [ feedback, { ...feedback, correction: '签收后 14 天' } ], redact);
		const decisions = [ review(first), null, review(second), { candidateId: second.id } ];
		const cases = confirmedFeedbackCases([ null, second, first, first ], decisions);
		assert.deepEqual(cases.map(c => c.id), [ first.id ]);
		assert.deepEqual(confirmedFeedbackCases([ second ], decisions.reverse()), []);
	});

	it('导出只使用校验过的字段快照', () => {
		const [ candidate ] = createFeedbackCandidates(trace, [ feedback ], redact);
		const approval = review(candidate);
		let reads = 0;
		candidate.example = {
			get input() { return ++reads <= 2 ? example.input : 'private'; },
			expectedText: example.expectedText
		};
		const [ result ] = confirmedFeedbackCases([ candidate ], [ approval ]);
		assert.equal(result.input, example.input);
	});
});
