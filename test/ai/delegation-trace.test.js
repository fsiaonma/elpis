const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { AgentRunAbortedError, stepsCalled, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { FileTraceStore } = require('../../dist/ai/store/reference/file-trace.store');
const { call, final, createOrchestrator, toolMessages } = require('./_harness');

const delegate = agent => ({
	tools: [ 'invoke_agent' ],
	script: [ call('tool', 'invoke_agent', { agent }), final('ok') ]
});
const delegations = steps => steps.filter(step => step.type === 'delegation');

describe('多级委派的 Trace 与 Eval', function() {
	let dir, store, traceService;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-delegation-'));
		store = new FileTraceStore(dir);
		traceService = new TraceService(store);
	});

	async function waitForWrites() {
		for (let i = 0; traceService.writes.size && i < 200; i += 1) { await delay(5); }
		assert.equal(traceService.writes.size, 0);
	}

	afterEach(async () => {
		await waitForWrites();
		fs.rmSync(dir, { recursive: true, force: true });
		assert.equal(traceService.activeRuns.size, 0, '写入完成后应释放父子运行');
	});

	function setup(agents) {
		const { orchestrator, planCalls } = createOrchestrator({
			agents,
			traceService,
			skills: [ { name: 'read', execute: async () => 'done' } ],
			tools: [ { name: 'invoke_agent', execute: ({ agent }) => orchestrator.invokeDelegatedAgent(agent, 'go') } ]
		});
		return { orchestrator, planCalls };
	}

	for (const mode of [ 'run', 'streamRun' ]) {
		it(`${mode} 的 A → B → C 层级与三份落盘 Trace 一致，C 用量只计一次`, async () => {
			const usage = { inputTokens: 2, outputTokens: 1, totalTokens: 3 };
			const { orchestrator } = setup({
				a: delegate('b'),
				b: delegate('c'),
				c: { skills: [ 'read' ], script: [ call('skill', 'read', {}), final('yes', usage) ] }
			});
			let result;
			if (mode === 'run') {
				result = await orchestrator.run('a', 'go');
			} else {
				for await (const event of orchestrator.streamRun('a', 'go')) {
					if (event.event === 'done') { result = event.data; }
				}
			}
			await waitForWrites();
			const root = await store.load(result.runId);
			assert.deepEqual(delegations(result.steps).map(step => step.agent), [ 'b' ]);
			assert.deepEqual(root.steps, JSON.parse(JSON.stringify(result.steps)));
			const [ b ] = delegations(root.steps);
			assert.deepEqual(delegations(b.steps).map(step => step.agent), [ 'c' ]);
			const [ c ] = delegations(b.steps);
			for (const step of [ b, c ]) {
				assert.equal(step.status, 'done');
				assert.deepEqual((await store.load(step.childRunId)).steps, step.steps);
			}
			for (const steps of [ result.steps, root.steps, b.steps, c.steps ]) {
				assert.ok(stepsCalled(steps, [ 'read' ]));
				assert.ok(stepsSucceeded(steps, [ 'read' ]));
			}
			assert.deepEqual(result.usage, usage);
		});
	}

	it('子规划失败时发出失败终态、保存已有步骤，父运行仍能处理工具错误', async () => {
		const { orchestrator, planCalls } = setup({
			a: delegate('b'),
			b: { skills: [ 'read' ], script: [ call('skill', 'read', {}), () => { throw new Error('planner failed'); } ] }
		});
		const events = [];
		let result;
		for await (const event of orchestrator.streamRun('a', 'go')) {
			if (event.event === 'step') { events.push(event.data); }
			if (event.event === 'done') { result = event.data; }
		}
		await waitForWrites();
		assert.equal(result.output, 'ok');
		assert.equal(JSON.parse(toolMessages(planCalls.at(-1))[0]).error.code, 'TOOL_ERROR');
		const frames = delegations(events);
		assert.deepEqual(frames.map(step => step.status), [ 'running', 'failed' ]);
		assert.deepEqual(frames[0].steps, []);
		const [ b ] = delegations((await store.load(result.runId)).steps);
		assert.equal(b.status, 'failed');
		assert.ok(b.endedAt >= b.startedAt);
		assert.equal(frames[1].endedAt, b.endedAt);
		const child = await store.load(b.childRunId);
		assert.deepEqual(child.steps, b.steps);
		assert.ok(stepsSucceeded(child.steps, [ 'read' ]));
		assert.ok(!('output' in child));
	});

	it('子规划期间取消时，父子 Trace 均收尾，父运行继续抛取消错误', async () => {
		const controller = new AbortController();
		const { orchestrator } = setup({
			a: delegate('b'),
			b: { script: [ () => { controller.abort(); return final('unused'); } ] }
		});
		let runId;
		await assert.rejects(orchestrator.run('a', 'go', { signal: controller.signal }), error => {
			runId = error.runId;
			return error instanceof AgentRunAbortedError;
		});
		await waitForWrites();
		const root = await store.load(runId);
		assert.equal(root.output, 'Run aborted.');
		const [ b ] = delegations(root.steps);
		assert.equal(b.status, 'aborted');
		assert.ok(b.endedAt >= b.startedAt);
		assert.equal((await store.load(b.childRunId)).output, 'Run aborted.');
		for (const id of [runId, b.childRunId]) {
			assert.deepEqual(traceService.status(id), { execution: 'cancelled', persistence: 'saved' });
		}
	});
});
