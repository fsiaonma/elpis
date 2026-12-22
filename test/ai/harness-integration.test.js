const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { AgentRunAbortedError, guardrailBlocked, runInSandbox, stepsCalled, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const invokeAgent = require('../../dist/ai/tool/builtin/invoke-agent.tool').default;
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { FileTraceStore } = require('../../dist/ai/store/reference/file-trace.store');
const { call, final, createOrchestrator } = require('./_harness');

const usage = { inputTokens: 2, outputTokens: 1, totalTokens: 3 };
const limits = { timeoutMs: 500, cpuTimeMs: 100, memoryMb: 64, maxOutputBytes: 1024 };
const delegate = () => call('tool', 'invoke_agent', { agent: 'child' });
const snapshot = value => JSON.parse(JSON.stringify(value));

async function collect(runtime, name, options, events = []) {
	for await (const event of runtime.streamRun(name, 'go', options)) {
		if (event.event === 'done') return event.data;
		events.push(event);
	}
	assert.fail('缺少 done 事件');
}

describe('Harness 跨模块运行边界', function() {
	let dir, store, traceService;
	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-harness-'));
		store = new FileTraceStore(dir);
		traceService = new TraceService(store);
	});

	async function flush() {
		for (let i = 0; traceService.writes.size && i < 200; i++) { await delay(5); }
		assert.equal(traceService.writes.size, 0);
	}

	afterEach(async () => {
		await flush();
		fs.rmSync(dir, { recursive: true, force: true });
	});

	function setup(agents, skills = [], options = {}) {
		const { orchestrator } = createOrchestrator({
			...options,
			traceService,
			agents: {
				child: { skills: [ 'read' ], script: [ call('skill', 'read', {}), final('child answer', usage) ] },
				...agents
			},
			skills: [ { name: 'read', execute: async (_, ctx) => ctx.context.tag }, ...skills ],
			tools: [ { name: 'invoke_agent', execute: ({ agent }) => orchestrator.invokeDelegatedAgent(agent, 'go') } ]
		});
		return orchestrator;
	}

	it('提前关闭流中止已分派的子沙箱，保留父子 Trace，停止规划且不写记忆', async () => {
		const parent = new AbortController();
		let markStarted, finish;
		const started = new Promise(resolve => { markStarted = resolve; });
		const cleaned = [];
		const adapter = {
			execute(request, signal) {
				markStarted({ request, signal });
				return new Promise(resolve => { finish = resolve; });
			},
			async cleanup(id, signal) {
				assert.equal(signal.aborted, false);
				await delay(5);
				cleaned.push(id);
			}
		};
		let plannedAgain = 0;
		const unwanted = () => { plannedAgain++; return final('unexpected'); };
		const writes = [];
		const runtime = setup({
			root: { tools: [ 'invoke_agent' ], script: [ delegate(), unwanted ] },
			child: { skills: [ 'parse' ], script: [ call('skill', 'parse', {}), unwanted ] }
		}, [ { name: 'parse', execute: (_, ctx) => runInSandbox(adapter, {
			operation: 'parse_resume', inputRef: 'doc', runId: ctx.runId, signal: ctx.signal, limits
		}) } ], { memoryStore: { load: async () => null, save: async row => writes.push(row) } });
		const it = runtime.streamRun('root', 'go', { threadId: 'early', signal: parent.signal });
		assert.equal((await it.next()).value.event, 'step');
		const { request, signal } = await started;
		await it.return();
		const cleanupAtClose = [ ...cleaned ];
		finish('late result');
		await delay(15);
		await flush();
		assert.equal(parent.signal.aborted, false);
		assert.equal(signal.aborted, true);
		assert.deepEqual(cleanupAtClose, [ request.executionId ]);
		assert.deepEqual(cleaned, cleanupAtClose);
		assert.equal(plannedAgain, 0);
		assert.equal(writes.length, 0);
		assert.equal(traceService.activeRuns.size, 0);
		const records = fs.readdirSync(dir).map(file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
		assert.equal(records.length, 2);
		assert.ok(records.every(record => record.output === 'Run aborted.'));
		const child = await store.load(request.runId);
		const delegation = records.find(r => r.agentName === 'root').steps.find(s => s.type === 'delegation');
		assert.equal(delegation.status, 'aborted');
		assert.deepEqual(delegation.steps, child.steps);
		assert.ok(stepsCalled(child.steps, [ 'parse' ]));
		assert.equal(stepsSucceeded(child.steps, [ 'parse' ]), false);
		assert.doesNotMatch(JSON.stringify(records), /late result/);
	});

	for (const mode of [ 'run', 'streamRun' ]) {
		for (const batch of [ false, true ]) {
			it(`${mode} 最后一轮${batch ? '并发' : '单次'}清理期间取消，不生成上限回答或写入记忆`, async () => {
				const controller = new AbortController();
				const cleaned = [], writes = [], events = [];
				const adapter = {
					async execute() { return 'summary'; },
					async cleanup(id) { cleaned.push(id); controller.abort(); }
				};
				const step = call('skill', 'parse', {});
				if (batch) step.response.tool_calls.push(...call('skill', 'read', {}).response.tool_calls);
				const runtime = setup({
					root: { skills: [ 'parse', 'read' ], script: [ step ] }
				}, [ { name: 'parse', execute: (_, ctx) => runInSandbox(adapter, {
					operation: 'parse_resume', inputRef: 'doc', signal: ctx.signal, limits
				}) } ], {
					runtime: { maxIterations: 1 },
					memoryStore: { load: async () => null, save: async row => writes.push(row) }
				});
				const options = { signal: controller.signal, context: { tag: 'ok' } };
				let runId;
				const task = mode === 'run' ? runtime.run('root', 'go', options) : collect(runtime, 'root', options, events);
				await assert.rejects(task, error => {
					runId = error.runId;
					return error instanceof AgentRunAbortedError;
				});
				await flush();
				const trace = await store.load(runId);
				assert.equal(trace.output, 'Run aborted.');
				assert.equal(cleaned.length, 1);
				assert.deepEqual(writes, []);
				assert.equal(traceService.activeRuns.size, 0);
				assert.ok(stepsCalled(trace.steps, [ 'parse' ]));
				assert.equal(stepsSucceeded(trace.steps, [ 'parse' ]), false);
				assert.equal(stepsSucceeded(trace.steps, [ 'read' ]), batch);
				assert.ok(!trace.steps.some(s => s.type === 'final'));
				if (mode === 'streamRun') assert.deepEqual(snapshot(events.map(e => e.data)), trace.steps);
			});
		}
	}

	it('没有外部取消信号时子 Skill 沿用旧上下文，流关闭后不会再规划', async () => {
		let ready, release;
		const started = new Promise(resolve => { ready = resolve; });
		let calls = 0;
		const next = () => { calls++; return final('unexpected'); };
		const runtime = setup({
			root: { tools: [ 'invoke_agent' ], script: [ delegate(), next ] },
			child: { skills: [ 'wait' ], script: [ call('skill', 'wait', {}), next ] }
		}, [ { name: 'wait', execute: (_, ctx) => {
			ready(ctx);
			return new Promise(resolve => { release = resolve; });
		} } ]);
		const it = runtime.streamRun('root', 'go');
		await it.next();
		const ctx = await started;
		const closing = it.return();
		release('ok');
		await closing;
		await flush();
		assert.equal('signal' in ctx, false);
		assert.equal(calls, 0);
		assert.equal(traceService.activeRuns.size, 0);
	});

	it('流消费末轮 plan、delta 或 final 时取消，不再推送回答或提交会话', async () => {
		for (const phase of [ 'plan', 'delta', 'final' ]) {
			const controller = new AbortController();
			const writes = [], events = [];
			const runtime = setup({ root: { script: [ final('answer') ] } }, [], {
				memoryStore: { load: async () => null, save: async row => writes.push(row) }
			});
			let runId;
			await assert.rejects(async () => {
				for await (const event of runtime.streamRun('root', 'go', { signal: controller.signal })) {
					const kind = event.event === 'step' ? event.data.type : event.event;
					events.push(kind);
					if (kind === phase) controller.abort();
				}
			}, error => {
				runId = error.runId;
				return error instanceof AgentRunAbortedError;
			});
			await flush();
			assert.equal(events.at(-1), phase);
			assert.equal(writes.length, 0);
			assert.equal((await store.load(runId)).output, 'Run aborted.');
			assert.equal(traceService.activeRuns.size, 0);
		}
	});

	it('同线程 run 与 streamRun 交错完成时保留两轮，按提交顺序截断历史', async () => {
		let ready, release;
		const started = new Promise(resolve => { ready = resolve; });
		const gate = new Promise(resolve => { release = resolve; });
		const history = Array.from({ length: 18 }, (_, i) => ({
			role: i % 2 ? 'assistant' : 'user', content: String(i)
		}));
		let row = { threadId: 'shared', messages: history, updatedAt: 1 };
		const memoryStore = {
			load: async () => structuredClone(row),
			save: async value => { row = structuredClone(value); }
		};
		const runtime = setup({
			slow: { script: [ async () => { ready(); await gate; return final('slow answer'); } ] },
			fast: { script: [ final('fast answer') ] }
		}, [], { memoryStore });
		const slow = runtime.run('slow', 'one', 'shared');
		await started;
		const fast = await collect(runtime, 'fast', 'shared');
		release();
		const last = await slow;
		await flush();
		assert.equal(row.messages.length, 20);
		assert.deepEqual(row.messages.slice(0, 16), history.slice(2));
		assert.deepEqual(row.messages.slice(-4).map(m => m.content), [ 'go', 'fast answer', 'one', 'slow answer' ]);
		for (const run of [ fast, last ]) assert.equal((await store.load(run.runId)).output, run.output);
	});

	it('同线程写入失败不会阻塞后续提交或其他线程，也不会把失败回答写回', async () => {
		let startSave, release;
		const saving = new Promise(resolve => { startSave = resolve; });
		const gate = new Promise(resolve => { release = resolve; });
		const rows = new Map();
		let busy = false, overlap = false;
		const memoryStore = {
			async load(id) {
				if (id === 'shared' && busy) overlap = true;
				return rows.get(id) ?? null;
			},
			async save(row) {
				if (row.messages.at(-1).content === 'failed') {
					busy = true;
					startSave();
					await gate;
					busy = false;
					throw Error('store failed');
				}
				rows.set(row.threadId, row);
			}
		};
		const runtime = setup({
			first: { script: [ final('failed') ] }, second: { script: [ final('ok') ] }, other: { script: [ final('other') ] }
		}, [], { memoryStore });
		const first = assert.rejects(runtime.run('first', 'discard', 'shared'), /store failed/);
		await saving;
		const second = collect(runtime, 'second', 'shared');
		await runtime.run('other', 'separate', 'other');
		release();
		await Promise.all([ first, second ]);
		assert.equal(overlap, false);
		assert.deepEqual(rows.get('shared').messages.map(m => m.content), [ 'go', 'ok' ]);
		assert.deepEqual(rows.get('other').messages.map(m => m.content), [ 'separate', 'other' ]);
	});

	it('内置委派输入被拒绝时，模型、流、Trace 和 Eval 一致，业务工具的同形返回值不受影响', async () => {
		const denied = call('tool', 'invoke_agent', { agent: 'child', input: 'deny' });
		const other = call('tool', 'business', {});
		denied.response.tool_calls.push(...other.response.tool_calls);
		const value = { ok: false, error: { code: 'GUARDRAIL_BLOCKED', message: 'business result' } };
		const { orchestrator, planCalls } = createOrchestrator({
			traceService, guardrail: { validateArguments: true, blockedKeywords: [ 'deny' ] },
			agents: {
				root: { tools: [ 'invoke_agent', 'business' ], script: [ denied, final('handled') ] },
				child: { script: [] }
			},
			tools: [
				invokeAgent({ moduleRef: { get: () => orchestrator } }),
				{ name: 'business', inputSchema: {}, execute: async () => value }
			]
		});
		const events = [];
		const result = await collect(orchestrator, 'root', 'test', events);
		await flush();
		const saved = await store.load(result.runId);
		assert.equal(fs.readdirSync(dir).length, 1);
		assert.ok(guardrailBlocked(saved.steps));
		assert.deepEqual(snapshot(result.steps), saved.steps);
		assert.deepEqual(snapshot(events.filter(e => e.event === 'step').map(e => e.data)), saved.steps);
		const blocked = saved.steps.filter(s => s.type === 'guardrail');
		assert.equal(blocked.length, 1);
		assert.equal(blocked[0].toolCallId, denied.toolCallId);
		assert.equal(blocked[0].name, 'invoke_agent');
		assert.equal(blocked[0].error.code, 'GUARDRAIL_BLOCKED');
		assert.ok(blocked[0].endedAt >= blocked[0].startedAt);
		assert.ok(!saved.steps.some(s => s.type === 'delegation'));
		assert.equal(stepsCalled(saved.steps, [ 'invoke_agent' ]), false);
		assert.ok(stepsSucceeded(saved.steps, [ 'business' ]));
		const messages = planCalls[1].messages.filter(m => m.role === 'tool');
		assert.deepEqual(messages.map(m => [ m.tool_call_id, JSON.parse(m.content) ]), [
			[ denied.toolCallId, { ok: false, error: blocked[0].error } ],
			[ other.toolCallId, { ok: true, result: value } ]
		]);
	});

	it('连续流式运行不会改写上一份结果，第二轮委派的用量与 Eval 匹配文件 Trace', async () => {
		const runtime = setup({
			root: { tools: [ 'invoke_agent' ], script: [ final('one'), delegate(), final('two') ] }
		});
		const first = await collect(runtime, 'root', 'thread');
		const before = snapshot(first);
		const second = await collect(runtime, 'root', { threadId: 'thread', context: { tag: 'second' } });
		await flush();
		assert.deepEqual(snapshot(first), before);
		assert.deepEqual(second.usage, usage);
		for (const run of [ first, second ]) {
			const saved = await store.load(run.runId);
			assert.deepEqual(snapshot(run.steps), saved.steps);
			assert.equal(stepsSucceeded(run.steps, [ 'read' ]), run === second);
		}
		const outside = await runtime.invokeDelegatedAgent('unknown', 'go');
		assert.equal(outside.error.code, 'NO_DELEGATION_CONTEXT');
		assert.equal(traceService.activeRuns.size, 0);
	});

	it('Skill 内另起的流有独立委派和事件，外层只统计自己的执行', async () => {
		const events = [];
		let inner;
		const runtime = setup({
			outer: { skills: [ 'start' ], script: [ call('skill', 'start', {}), final('outer answer') ] },
			inner: { tools: [ 'invoke_agent' ], script: [ delegate(), final('inner answer') ] }
		}, [ { name: 'start', execute: async () => {
			inner = await collect(runtime, 'inner', { context: { tag: 'inner-only' } });
			return 'finished';
		} } ]);
		const outer = await collect(runtime, 'outer', { context: { tag: 'outer' } }, events);
		await flush();
		assert.doesNotMatch(JSON.stringify(events), /inner-only|inner answer|child answer/);
		assert.equal(outer.usage, undefined);
		assert.deepEqual(inner.usage, usage);
		assert.equal(stepsSucceeded(outer.steps, [ 'read' ]), false);
		assert.ok(stepsSucceeded(inner.steps, [ 'read' ]));
		for (const run of [ outer, inner ]) {
			assert.deepEqual(snapshot(run.steps), (await store.load(run.runId)).steps);
		}
	});

	it('并发根运行的相同子 Agent 使用各自上下文和运行 ID', async () => {
		const plan = messages => messages.at(-1).role === 'tool' ? final('child answer', usage) : call('skill', 'read', {});
		const runtime = setup({
			left: { tools: [ 'invoke_agent' ], script: [ delegate(), final('left') ] },
			right: { tools: [ 'invoke_agent' ], script: [ delegate(), final('right') ] },
			child: { skills: [ 'read' ], script: Array(4).fill(plan) }
		});
		const results = await Promise.all([ 'left', 'right' ].map(async tag => {
			const events = [];
			const result = await collect(runtime, tag, { threadId: tag, context: { tag } }, events);
			const reads = events.filter(e => e.data.name === 'read');
			assert.deepEqual(reads.map(e => [ e.data.parentRunId, e.data.result ]), [ [ result.runId, tag ] ]);
			return result;
		}));
		await flush();
		const ids = new Set();
		for (const result of results) {
			const child = result.steps.find(s => s.type === 'delegation');
			ids.add(result.runId);
			ids.add(child.childRunId);
			assert.deepEqual(snapshot(child.steps), (await store.load(child.childRunId)).steps);
			assert.deepEqual(result.usage, usage);
		}
		assert.equal(ids.size, 4);
	});
});
