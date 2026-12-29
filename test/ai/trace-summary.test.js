const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { observeCapabilityRun } = require('../../dist/ai/trace/capability');

const stamp = { id: 'resume.chat', implementation: 'src/insights.ts', revision: 'resume-v1' };
function setup(store, options) {
	const service = new TraceService(store, {
		get: () => ({ mode: 'summary', retries: 0, timeoutMs: 100, ...options }),
	});
	service.logger.error = () => {};
	return service;
}
const begin = trace => trace.createRun({ agentName: 'coach', owner: 'private-owner', input: 'private-input' });

describe('CA-08 · 私密应用的服务端执行摘要', () => {
	it('只向 Store 提交摘要，委派、能力版本和失败状态可复查，不保留用户内容', async () => {
		const writes = [];
		const store = { save: async row => writes.push(row), load: async () => writes.at(-1) };
		const trace = setup(store);
		const id = begin(trace);
		const childRunId = randomUUID();
		const call = { type: 'skill', name: 'insights', args: 'private-args', result: 'private-profile',
			capability: { ...stamp, extra: 'private-extra' } };
		trace.addStep(id, { type: 'plan', action: 'private-action' });
		trace.addStep(id, call);
		trace.addStep(id, { type: 'skill', name: 'private-unregistered', error: { code: 'NOT_FOUND' } });
		const steps = [];
		trace.addStep(id, { type: 'delegation', childRunId, agent: 'helper', steps, output: 'private-history' });
		steps.push({ ...call, error: { code: 'SKILL_ERROR', message: 'private-error' } });
		assert.doesNotMatch(JSON.stringify(await trace.load(id)), /private/);
		trace.finalize(id, 'private-answer');
		assert.deepEqual(await trace.flush(id), { execution: 'completed', persistence: 'saved' });
		assert.doesNotMatch(JSON.stringify(writes), /private/);
		const row = await setup(store).load(id);
		assert.equal(row.runId, id);
		assert.equal(row.summary.execution, 'completed');
		assert.deepEqual(observeCapabilityRun(row,stamp.id).attempts.map(a => [a.runId,a.path,a.status,a.revision]),
			[[id,[1],'succeeded','resume-v1'],[childRunId,[3,0],'failed','resume-v1']]);
	});

	it('摘要只供服务端核查，即使原调用者获准查看 Trace 也不从 HTTP 暴露', async () => {
		const { AiController } = require('../../dist/ai/ai.controller');
		const { scopeKey } = require('../../dist/ai/access');
		let row;
		const trace = setup({ save: async run => { row = run; }, load: async () => row });
		const id = trace.createRun({ agentName: 'coach', owner: scopeKey('member') });
		trace.addStep(id, { type:'skill', name:'insights', capability:stamp, result:'private' });
		trace.finalize(id, 'private-answer');
		assert.equal((await trace.flush(id)).persistence, 'saved');
		const actions = [];
		for (const scope of ['member','other']) {
			const access = { scope, authorize: action => { actions.push(action); return true; }, present: value => value };
			const controller = new AiController(null, null, null, trace, { get: () => () => access });
			await assert.rejects(controller.getTrace(id, {}), e => e.getResponse().code === 40401);
		}
		assert.deepEqual(actions, Array(2).fill({type:'trace',runId:id}));
		assert.equal('owner' in row,false);
		row.input = 'private';
		assert.equal(await trace.load(id),null);
	});

	it('空写、错误运行、篡改步骤、过期和超时都不算保存成功', async () => {
		for (const read of [() => null, r => ({ ...r, runId: randomUUID() }), r => ({ ...r, steps: [] }),
			r => ({ ...r, summary: { execution: 'failed' } }), () => new Promise(() => {})]) {
			let row;
			const trace = setup({ save: async r => { row = r; }, load: async () => read(row) }, { timeoutMs: 25 });
			const id = begin(trace);
			trace.addStep(id, { type: 'skill', name: 'insights', capability: stamp });
			trace.finalize(id, 'private-answer');
			assert.equal((await trace.flush(id)).persistence, 'failed');
			assert.equal(await trace.load(id), null);
		}
	});

	it('摘要不序列化原文，取消与失败可区分，读旧记录时不返回原文', async () => {
		let row;
		const store = { save: async run => { row = run; }, load: async () => row };
		const trace = setup(store);
		for (const execution of ['cancelled','failed']) {
			const id = trace.createRun({ agentName:'coach', input: 123n });
			if (execution === 'failed') trace.close(id);
			else trace.finalize(id, 'private', execution);
			assert.equal((await trace.flush(id)).persistence, 'saved');
			assert.equal(row.summary.execution, execution);
			row = { runId:id, input:'private', steps:[] };
			assert.equal(await trace.load(id), null);
			assert.deepEqual(await new TraceService(store).load(id),row);
		}
		assert.throws(() => setup(store, { mode: 'sumary' }), /trace.mode/);
	});
});
