const assert = require('node:assert/strict');
const { setTimeout: delay, setImmediate: nextTurn } = require('node:timers/promises');
const { call, final, createOrchestrator, toolMessages } = require('./_harness');

function interval(step) {
	return [ step.startedAt, step.endedAt ];
}

describe('T01 Trace 步骤计时', function() {
	it('run 的规划、单次 Skill 和 Tool 各自覆盖实际等待区间', async () => {
		const measured = {};
		const timed = (type, value) => async () => {
			const start = Date.now();
			await delay(15);
			measured[type] = [ start, Date.now() ];
			return value;
		};
		const { orchestrator, traces } = createOrchestrator({
			agents: { a: {
				skills: [ 'read' ], tools: [ 'write' ],
				script: [ timed('plan', call('skill', 'read', {})), call('tool', 'write', {}), final('ok') ]
			} },
			skills: [ { name: 'read', execute: timed('skill', 'read') } ],
			tools: [ { name: 'write', execute: timed('tool', 'written') } ]
		});

		const { runId, steps } = await orchestrator.run('a', 'go');
		assert.deepEqual(traces[runId].steps, steps);
		for (const type of [ 'plan', 'skill', 'tool' ]) {
			const [ start, end ] = measured[type];
			const step = steps.find(item => item.type === type);
			assert.ok(end > start);
			assert.ok(step.startedAt <= start && step.endedAt >= end, type);
		}
	});

	it('streamRun 并发调用独立计时，失败及成功步骤与 done、Trace 一致', async () => {
		const batch = call('skill', 'slow', {});
		batch.response.tool_calls.push(...call('tool', 'fast', {}).response.tool_calls);
		// 先启动 slow，等 fast 已经上报后再完成 slow。用可控时钟区分两个起点。
		let now = 1000;
		const { orchestrator, traces, planCalls } = createOrchestrator({
			agents: { a: {
				skills: [ 'slow' ], tools: [ 'fast' ],
				script: [ () => { now += 10; return batch; }, final('ok') ]
			} },
			skills: [ { name: 'slow', execute: async () => {
				now += 5;
				await nextTurn();
				now += 20;
				return 'slow result';
			} } ],
			tools: [ { name: 'fast', execute: async () => {
				now += 3;
				throw new Error('failed');
			} } ]
		});

		const events = [];
		let done;
		const realNow = Date.now;
		try {
			Date.now = () => now;
			for await (const event of orchestrator.streamRun('a', 'go')) {
				if (event.event === 'step') { events.push({ ...event.data }); }
				if (event.event === 'done') { done = event.data; }
			}
		} finally {
			Date.now = realNow;
		}

		assert.deepEqual(events, done.steps);
		assert.deepEqual(traces[done.runId].steps, events);
		const [ plan, fast, slow ] = events;
		assert.deepEqual(interval(plan), [ 1000, 1010 ]);
		assert.equal(fast.name, 'fast');
		assert.equal(fast.error.code, 'TOOL_ERROR');
		assert.deepEqual(interval(fast), [ 1015, 1018 ]);
		assert.equal(slow.name, 'slow');
		assert.deepEqual(interval(slow), [ 1010, 1038 ]);
		assert.deepEqual(interval(events.at(-1)), [ 1038, 1038 ]);
		assert.equal(JSON.parse(toolMessages(planCalls[1])[0]).result, 'slow result');
	});

	it('委派区间包含子 Agent 的规划，保留子 Trace 且不重复记录 invoke_agent', async () => {
		const { orchestrator, traces } = createOrchestrator({
			agents: {
				parent: { tools: [ 'invoke_agent' ], script: [ call('tool', 'invoke_agent', { agent: 'child' }), final('ok') ] },
				child: { script: [ async () => { await delay(15); return final('child done'); } ] }
			},
			tools: [ { name: 'invoke_agent', execute: ({ agent }) => orchestrator.invokeDelegatedAgent(agent, 'go') } ]
		});

		const { steps } = await orchestrator.run('parent', 'go');
		assert.equal(steps.filter(step => step.type === 'delegation').length, 1);
		assert.ok(!steps.some(step => step.name === 'invoke_agent'));
		const delegation = steps.find(step => step.type === 'delegation');
		assert.equal(delegation.status, 'done');
		assert.deepEqual(delegation.steps, traces[delegation.childRunId].steps);
		const plan = delegation.steps[0];
		assert.ok(plan.endedAt > plan.startedAt);
		assert.ok(delegation.startedAt <= plan.startedAt && delegation.endedAt >= plan.endedAt);
	});

	it('hooks 保留已经采集的起止时间，即使稍后才写入步骤', () => {
		const { orchestrator } = createOrchestrator({ agents: {} });
		const runId = orchestrator.traceService.createRun({ agentName: 'a', input: 'go' });
		const steps = [];
		orchestrator.createHooks(steps, runId).onPlanStep({
			type: 'plan', iteration: 1, startedAt: 0, endedAt: 12
		});
		assert.deepEqual(interval(steps[0]), [ 0, 12 ]);
	});
});
