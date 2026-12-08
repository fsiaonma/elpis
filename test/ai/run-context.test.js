const assert = require('assert');
const { AgentRunAbortedError } = require('../../dist/ai/contracts');
const { sumStepUsage } = require('../../dist/ai/runtime/langgraph/langgraph-orchestrator.service');
const { usageFromAIMessage } = require('../../dist/ai/runtime/langchain/langchain-planner.service');
const { call, final, createOrchestrator } = require('./_harness');

function recorder(name, seen) {
	return {
		name,
		description: '',
		inputSchema: {},
		execute: async (input, ctx) => {
			seen.push({ name, input, ctx });
			return { ok: true };
		}
	};
}

describe('E2 Skill 拿到运行上下文', function() {
	it('options.context、runId、Agent 名传到 Skill', async () => {
		const seen = [];
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'probe' ], script: [ call('skill', 'probe', { q: 1 }), final('ok') ] } },
			skills: [ recorder('probe', seen) ]
		});

		const result = await orchestrator.run('a', 'hi', { threadId: 't-1', context: { analysisId: 'A1' } });

		assert.strictEqual(result.threadId, 't-1');
		assert.strictEqual(seen.length, 1);
		assert.deepStrictEqual(seen[0].input, { q: 1 });
		assert.deepStrictEqual(seen[0].ctx, {
			runId: result.runId,
			agentName: 'a',
			context: { analysisId: 'A1' }
		});
	});

	it('第三个参数仍可以是 threadId 字符串', async () => {
		const seen = [];
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'probe' ], script: [ call('skill', 'probe', {}), final('ok') ] } },
			skills: [ recorder('probe', seen) ]
		});

		const result = await orchestrator.run('a', 'hi', 't-2');
		assert.strictEqual(result.threadId, 't-2');
		assert.deepStrictEqual(seen[0].ctx, { runId: result.runId, agentName: 'a', context: {} });

		const auto = await createOrchestrator({ agents: { a: { script: [ final('ok') ] } } }).orchestrator.run('a', 'hi');
		assert.strictEqual(auto.threadId, 'thread-auto');
	});

	it('Skill 改动收到的上下文不影响下一次调用', async () => {
		const seen = [];
		const mutating = recorder('probe', seen);
		const execute = mutating.execute;
		mutating.execute = async (input, ctx) => {
			const result = await execute(input, { ...ctx });
			ctx.runId = 'tampered';
			return result;
		};
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'probe' ], script: [ call('skill', 'probe', {}), call('skill', 'probe', {}), final('ok') ] } },
			skills: [ mutating ]
		});

		const result = await orchestrator.run('a', 'hi');
		assert.strictEqual(seen[1].ctx.runId, result.runId);
	});

	it('streamRun 同样传递上下文', async () => {
		const seen = [];
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'probe' ], script: [ call('skill', 'probe', {}), final('ok') ] } },
			skills: [ recorder('probe', seen) ]
		});

		let done;
		for await (const event of orchestrator.streamRun('a', 'hi', { context: { analysisId: 'A2' } })) {
			if (event.event === 'done') { done = event.data; }
		}
		assert.strictEqual(done.output, 'ok');
		assert.deepStrictEqual(seen[0].ctx, { runId: done.runId, agentName: 'a', context: { analysisId: 'A2' } });
	});

	it('被委派的 Agent：Skill 拿到子运行的 runId 和 Agent 名，沿用调用方上下文', async () => {
		const seen = [];
		let harness;
		const invokeAgent = {
			name: 'invoke_agent',
			description: '',
			inputSchema: {},
			execute: async (raw) => harness.orchestrator.invokeDelegatedAgent(raw.agent, raw.input)
		};
		harness = createOrchestrator({
			agents: {
				parent: { tools: [ 'invoke_agent' ], script: [ call('tool', 'invoke_agent', { agent: 'child', input: 'sub' }), final('parent done') ] },
				child: { skills: [ 'probe' ], script: [ call('skill', 'probe', {}), final('child done') ] }
			},
			skills: [ recorder('probe', seen) ],
			tools: [ invokeAgent ]
		});

		const result = await harness.orchestrator.run('parent', 'hi', { context: { analysisId: 'A3' } });
		const delegation = result.steps.find(step => step.type === 'delegation');

		assert.strictEqual(result.output, 'parent done');
		assert.notStrictEqual(delegation.childRunId, result.runId);
		assert.deepStrictEqual(seen[0].ctx, {
			runId: delegation.childRunId,
			agentName: 'child',
			context: { analysisId: 'A3' }
		});
	});
});

describe('E5 模型用量', function() {
	const u = (inputTokens, outputTokens) => ({ inputTokens, outputTokens, totalTokens: inputTokens + outputTokens });

	it('规划步骤记录用量，结果里给出合计', async () => {
		const { orchestrator, traces } = createOrchestrator({
			agents: { a: { skills: [ 'probe' ], script: [ call('skill', 'probe', {}, u(100, 10)), final('ok', u(150, 20)) ] } },
			skills: [ recorder('probe', []) ]
		});

		const result = await orchestrator.run('a', 'hi');
		const planSteps = result.steps.filter(step => step.type === 'plan');

		assert.deepStrictEqual(planSteps.map(step => step.usage), [ u(100, 10), u(150, 20) ]);
		assert.deepStrictEqual(result.usage, u(250, 30));
		// Trace 里的步骤同样带用量
		assert.deepStrictEqual(
			traces[result.runId].steps.filter(step => step.type === 'plan').map(step => step.usage),
			[ u(100, 10), u(150, 20) ]
		);
	});

	it('模型服务不返回用量时，步骤和结果都不带 usage 字段', async () => {
		const { orchestrator } = createOrchestrator({ agents: { a: { script: [ final('ok') ] } } });
		const result = await orchestrator.run('a', 'hi');

		assert.deepStrictEqual(Object.keys(result).sort(), [ 'output', 'runId', 'steps', 'threadId' ]);
		result.steps.forEach(step => assert(!('usage' in step)));
	});

	it('合计包含被委派 Agent 的用量', async () => {
		let harness;
		harness = createOrchestrator({
			agents: {
				parent: { tools: [ 'invoke_agent' ], script: [ call('tool', 'invoke_agent', { agent: 'child', input: 'x' }, u(10, 1)), final('p', u(20, 2)) ] },
				child: { script: [ final('c', u(300, 30)) ] }
			},
			tools: [ { name: 'invoke_agent', description: '', inputSchema: {}, execute: async raw => harness.orchestrator.invokeDelegatedAgent(raw.agent, raw.input) } ]
		});

		const result = await harness.orchestrator.run('parent', 'hi');
		assert.deepStrictEqual(result.usage, u(330, 33));
	});

	it('streamRun 的 done 事件带用量', async () => {
		const { orchestrator } = createOrchestrator({ agents: { a: { script: [ final('ok', u(7, 3)) ] } } });
		let done;
		for await (const event of orchestrator.streamRun('a', 'hi')) {
			if (event.event === 'done') { done = event.data; }
		}
		assert.deepStrictEqual(done.usage, u(7, 3));
	});

	it('sumStepUsage 忽略不是用量结构的 usage 字段', () => {
		assert.strictEqual(sumStepUsage([ { type: 'plan', iteration: 1, usage: 'n/a' }, { type: 'final', iteration: 1 } ]), undefined);
	});

	it('usageFromAIMessage 读取 LangChain 的 usage_metadata', () => {
		assert.deepStrictEqual(
			usageFromAIMessage({ usage_metadata: { input_tokens: 12, output_tokens: 5, total_tokens: 17 } }),
			u(12, 5)
		);
		assert.deepStrictEqual(usageFromAIMessage({ usage_metadata: { input_tokens: 12, output_tokens: 5 } }), u(12, 5));
		assert.strictEqual(usageFromAIMessage({}), undefined);
	});
});

describe('E5 运行可取消', function() {
	it('运行中取消：不再规划下一步，抛出 AgentRunAbortedError，Trace 有记录', async () => {
		const controller = new AbortController();
		const seen = [];
		const { orchestrator, planCalls, traces } = createOrchestrator({
			agents: { a: { skills: [ 'probe', 'stop' ], script: [ call('skill', 'stop', {}), call('skill', 'probe', {}), final('never') ] } },
			skills: [
				recorder('probe', seen),
				{ name: 'stop', description: '', inputSchema: {}, execute: async (input, ctx) => {
					assert.strictEqual(ctx.signal, controller.signal);
					controller.abort();
					return {};
				} }
			]
		});

		let error;
		try {
			await orchestrator.run('a', 'hi', { signal: controller.signal });
		} catch (e) {
			error = e;
		}

		assert(error instanceof AgentRunAbortedError);
		assert.strictEqual(error.code, 'RUN_ABORTED');
		assert.strictEqual(planCalls.length, 1);
		assert.strictEqual(seen.length, 0);
		assert.strictEqual(traces[error.runId].output, 'Run aborted.');
	});

	it('开始前已取消：不调用模型', async () => {
		const controller = new AbortController();
		controller.abort();
		const { orchestrator, planCalls } = createOrchestrator({ agents: { a: { script: [ final('never') ] } } });

		await assert.rejects(
			() => orchestrator.run('a', 'hi', { signal: controller.signal }),
			error => error instanceof AgentRunAbortedError
		);
		assert.strictEqual(planCalls.length, 0);
	});

	it('取消信号传给模型调用；模型调用因取消而报错时同样抛出 AgentRunAbortedError', async () => {
		const controller = new AbortController();
		const { orchestrator, planCalls } = createOrchestrator({
			agents: { a: { script: [ () => { controller.abort(); throw new Error('Request was aborted.'); } ] } }
		});

		await assert.rejects(
			() => orchestrator.run('a', 'hi', { signal: controller.signal }),
			error => error instanceof AgentRunAbortedError
		);
		assert.strictEqual(planCalls[0].context.signal, controller.signal);
	});

	it('streamRun 取消后同样抛出', async () => {
		const controller = new AbortController();
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'stop' ], script: [ call('skill', 'stop', {}), final('never') ] } },
			skills: [ { name: 'stop', description: '', inputSchema: {}, execute: async () => { controller.abort(); return {}; } } ]
		});

		const events = [];
		await assert.rejects(async () => {
			for await (const event of orchestrator.streamRun('a', 'hi', { signal: controller.signal })) {
				events.push(event.event);
			}
		}, error => error instanceof AgentRunAbortedError);
		assert(events.indexOf('done') === -1);
	});

	it('没有取消时，其他错误原样抛出', async () => {
		const { orchestrator } = createOrchestrator({
			agents: { a: { script: [ () => { throw new Error('model exploded'); } ] } }
		});
		await assert.rejects(() => orchestrator.run('a', 'hi', { signal: new AbortController().signal }), /model exploded/);
	});
});
