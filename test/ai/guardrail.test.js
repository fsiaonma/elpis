const assert = require('node:assert/strict');
const { ChatOpenAI } = require('@langchain/openai');
const { guardrailBlocked, stepsCalled, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const { ExecutorService } = require('../../dist/ai/tool/executor.service');
const { call, final, createOrchestrator, toolMessages } = require('./_harness');

const strict = { validateArguments: true };
const schema = {
	type: 'object',
	properties: { mode: { enum: [ 'preview' ] }, count: { type: 'integer' } },
	required: [ 'mode' ],
	additionalProperties: false
};

function operation(name, seen, inputSchema = schema) {
	return { name, inputSchema, execute: async args => {
		seen.push({ name, args });
		return 'ok';
	} };
}

describe('T03 Guardrail 执行前参数校验', function() {
	it('保留原有两参数构造的执行器行为', async () => {
		const seen = [];
		const executor = new ExecutorService({ get: () => operation('read', seen) }, { get: () => undefined });
		const result = await executor.execute({ type: 'skill', name: 'read' }, {
			skillNames: new Set([ 'read' ]), toolNames: new Set()
		});
		assert.equal(result.success, true);
		assert.deepEqual(seen, [ { name: 'read', args: {} } ]);
	});

	it('默认关闭，旧输入规则不影响工具参数，无效 JSON 仍回退为空对象', async () => {
		const malformed = call('tool', 'edit', {});
		malformed.response.tool_calls[0].function.arguments = '{';
		for (const guardrail of [ undefined, { blockedKeywords: [ 'apply' ] }, { validateArguments: false } ]) {
			const seen = [];
			const { orchestrator } = createOrchestrator({
				guardrail,
				agents: { a: { tools: [ 'edit' ], script: [ call('tool', 'edit', { mode: 'apply' }), malformed, final('ok') ] } },
				tools: [ operation('edit', seen) ]
			});
			const run = await orchestrator.run('a', 'go');
			assert.deepEqual(seen.map(item => item.args), [ { mode: 'apply' }, {} ]);
			assert.equal(guardrailBlocked(run.steps), false);
		}
	});

	it('原关键词与正则检查仍在规划前拦截', async () => {
		const { orchestrator, planCalls } = createOrchestrator({
			guardrail: { ...strict, blockedKeywords: [ 'deny' ], blockedPatterns: [ /no-go/i ] },
			agents: { a: { script: [] } }
		});
		for (const input of [ 'DENY', 'No-Go' ]) {
			const run = await orchestrator.run('a', input);
			assert.deepEqual(run.steps.map(s => [ s.type, s.iteration ]), [ [ 'guardrail', 0 ] ]);
		}
		assert.equal(planCalls.length, 0);
	});

	it('全局和粘连正则对每次输入独立检查，保留配置中的游标', async () => {
		for (const pattern of [ /no-go/gi, /no-go/iy ]) {
			const { orchestrator, planCalls } = createOrchestrator({
				guardrail: { blockedPatterns: [ pattern ] },
				agents: { a: { script: [ final('unexpected') ] } }
			});
			const first = await orchestrator.run('a', 'No-Go');
			const second = await orchestrator.run('a', 'No-Go');
			assert.ok(guardrailBlocked(first.steps) && guardrailBlocked(second.steps));
			assert.equal(pattern.lastIndex, 0);
			assert.equal(planCalls.length, 0);
		}
	});

	it('拒绝 Tool 后业务函数未执行，原因写入 Trace 和观察消息，Eval 不算作调用', async () => {
		const seen = [];
		const { orchestrator, traces, planCalls } = createOrchestrator({
			guardrail: strict,
			agents: { a: { tools: [ 'edit' ], script: [ call('tool', 'edit', { mode: 'apply' }), final('blocked') ] } },
			tools: [ operation('edit', seen) ]
		});
		const run = await orchestrator.run('a', 'go');
		assert.deepEqual(seen, []);
		assert.deepEqual(run.steps.map(s => s.type), [ 'plan', 'guardrail', 'observe', 'plan', 'final' ]);
		const step = traces[run.runId].steps[1];
		assert.equal(step.iteration, 1);
		assert.equal(step.actionType, 'tool');
		assert.equal(step.name, 'edit');
		assert.equal(step.error.code, 'GUARDRAIL_BLOCKED');
		assert.match(step.reason, /mode.*enum/);
		assert.ok(!JSON.stringify(step).includes('apply'));
		assert.deepEqual(JSON.parse(toolMessages(planCalls[1])[0]), { ok: false, error: step.error });
		assert.equal(guardrailBlocked(run.steps), true);
		assert.equal(stepsCalled(run.steps, [ 'edit' ]), false);
		assert.equal(stepsSucceeded(run.steps, [ 'edit' ]), false);
	});

	it('Skill 不隐式转换参数，下一轮修正后只执行一次', async () => {
		const seen = [];
		const valid = { mode: 'preview', count: 1 };
		const { orchestrator } = createOrchestrator({
			guardrail: strict,
			agents: { a: { skills: [ 'read' ], script: [
				call('skill', 'read', { mode: 'preview', count: '1' }),
				call('skill', 'read', valid), final('ok')
			] } },
			skills: [ operation('read', seen) ]
		});
		const { steps } = await orchestrator.run('a', 'go');
		assert.deepEqual(seen, [ { name: 'read', args: valid } ]);
		assert.equal(steps[1].actionType, 'skill');
		assert.match(steps[1].reason, /count.*type/);
		assert.equal(stepsSucceeded(steps, [ 'read' ]), true);
	});

	it('streamRun 逐个检查并发调用，保留合法操作、消息 ID 和事件记录', async () => {
		const seen = [];
		const batch = call('skill', 'read', { mode: 'preview' });
		const denied = call('tool', 'remote', {});
		batch.response.tool_calls.push(...denied.response.tool_calls);
		const { orchestrator, planCalls, traces } = createOrchestrator({
			guardrail: strict,
			agents: { a: { skills: [ 'read' ], tools: [ 'remote' ], script: [ batch, final('ok') ] } },
			skills: [ operation('read', seen) ],
			tools: [ { ...operation('remote', seen), source: 'mcp' } ]
		});
		const events = [];
		let done;
		for await (const event of orchestrator.streamRun('a', 'go')) {
			if (event.event === 'step') events.push(event.data);
			if (event.event === 'done') done = event.data;
		}
		assert.deepEqual(seen.map(item => item.name), [ 'read' ]);
		assert.deepEqual(events, done.steps);
		assert.deepEqual(traces[done.runId].steps, events);
		const blocked = events.find(s => s.type === 'guardrail');
		assert.equal(blocked.toolCallId, denied.toolCallId);
		assert.match(blocked.reason, /required/);
		const messages = planCalls[1].messages.filter(m => m.role === 'tool');
		assert.deepEqual(messages.map(m => [ m.tool_call_id, JSON.parse(m.content).ok ]), [
			[ batch.toolCallId, true ], [ denied.toolCallId, false ]
		]);
	});

	it('无效 JSON 即使遇到宽松 Schema 也拒绝，合法空对象可以执行', async () => {
		const seen = [];
		const malformed = call('tool', 'read', {});
		malformed.response.tool_calls[0].function.arguments = '{';
		const { orchestrator } = createOrchestrator({
			guardrail: strict,
			agents: { a: { tools: [ 'read' ], script: [ malformed, call('tool', 'read', {}), final('ok') ] } },
			tools: [ operation('read', seen, {}) ]
		});
		const { steps } = await orchestrator.run('a', 'go');
		assert.deepEqual(seen, [ { name: 'read', args: {} } ]);
		assert.match(steps[1].reason, /JSON/);
	});

	it('校验传给业务的实际参数，缺参和额外字段都不会被自动修正', async () => {
		const seen = [];
		const { orchestrator } = createOrchestrator({
			guardrail: strict,
			agents: { a: { tools: [ 'edit' ], script: [
				call('tool', 'edit', null), call('tool', 'edit', { mode: 'preview', extra: true }), final('ok')
			] } },
			tools: [ operation('edit', seen, {
				...schema, properties: { mode: { type: 'string', default: 'preview' } }
			}) ]
		});
		const { steps } = await orchestrator.run('a', 'go');
		assert.deepEqual(seen, []);
		const blocked = steps.filter(s => s.type === 'guardrail');
		assert.match(blocked[0].reason, /required/);
		assert.match(blocked[1].reason, /additionalProperties/);
	});

	it('无效或异步 Schema 拒绝执行，未声明和未注册仍保留原错误', async () => {
		const seen = [];
		const { orchestrator } = createOrchestrator({
			guardrail: strict,
			agents: { a: { tools: [ 'broken', 'async', 'missing' ], script: [
				...[ 'broken', 'async', 'missing', 'unknown' ].map(name => call('tool', name, {})), final('ok')
			] } },
			tools: [ operation('broken', seen, { type: 'bad' }), operation('async', seen, { $async: true }) ]
		});
		const { steps } = await orchestrator.run('a', 'go');
		assert.deepEqual(seen, []);
		assert.deepEqual(steps.filter(s => s.error).map(s => s.error.code), [
			'GUARDRAIL_BLOCKED', 'GUARDRAIL_BLOCKED', 'TOOL_NOT_FOUND', 'UNKNOWN_ACTION'
		]);
	});

	it('拒绝 invoke_agent 不创建子运行，合法委派中的子 Agent 也检查参数', async () => {
		const seen = [];
		const { orchestrator, traces } = createOrchestrator({
			guardrail: strict,
			agents: {
				parent: { tools: [ 'invoke_agent' ], script: [
					call('tool', 'invoke_agent', {}), call('tool', 'invoke_agent', { agent: 'child' }), final('done')
				] },
				child: { skills: [ 'read' ], script: [ call('skill', 'read', {}), final('blocked') ] }
			},
			tools: [ {
				name: 'invoke_agent', inputSchema: { type: 'object', required: [ 'agent' ] },
				execute: async args => {
					seen.push(args.agent);
					return orchestrator.invokeDelegatedAgent(args.agent, 'go');
				}
			} ],
			skills: [ operation('read', seen) ]
		});
		const run = await orchestrator.run('parent', 'go');
		assert.deepEqual(seen, [ 'child' ]);
		assert.equal(Object.keys(traces).length, 2);
		assert.equal(run.steps[1].type, 'guardrail');
		assert.equal(run.steps[1].name, 'invoke_agent');
		const child = run.steps.find(s => s.type === 'delegation');
		assert.equal(child.steps[1].type, 'guardrail');
		assert.equal(child.steps[1].name, 'read');
		assert.deepEqual(child.steps, traces[child.childRunId].steps);
	});
});

describe('T03 规划器与 Guardrail 的参数传递', function() {
	const malformed = { id: 'bad', type: 'function', function: { name: 'edit', arguments: '{' } };
	const valid = { id: 'good', type: 'function', function: { name: 'edit', arguments: '{}' } };

	// 仅替换模型传输，保留 LangChain 对原始响应的拆分和下一轮请求序列化。
	async function runModel(calls, guardrail = strict, inputSchema = {}) {
		const requests = [];
		const seen = [];
		const { orchestrator, traces } = createOrchestrator({
			agents: { a: { tools: [ 'edit' ], script: [] } },
			tools: [ { ...operation('edit', seen, inputSchema), description: 'edit' } ],
			guardrail,
			llm: { default: 'local', models: { local: { provider: 'openai-compatible', apiKey: 'offline' } } }
		});
		const original = ChatOpenAI.prototype.completionWithRetry;
		ChatOpenAI.prototype.completionWithRetry = async ({ messages }) => {
			requests.push(messages);
			const first = requests.length === 1;
			const message = first ? { role: 'assistant', content: '', tool_calls: calls } : { role: 'assistant', content: 'ok' };
			return {
				id: 'offline', model: 'local', usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
				choices: [ { index: 0, finish_reason: first ? 'tool_calls' : 'stop', message } ]
			};
		};
		try {
			const result = await orchestrator.run('a', 'go');
			return { result, seen, requests, steps: traces[result.runId].steps };
		} finally {
			ChatOpenAI.prototype.completionWithRetry = original;
		}
	}

	it('只有非法 JSON 时拒绝调用并继续规划，宽松 Schema 也不执行', async () => {
		const { result, seen, requests, steps } = await runModel([ malformed ]);
		assert.deepEqual(seen, []);
		assert.ok(guardrailBlocked(steps));
		assert.equal(stepsCalled(steps, [ 'edit' ]), false);
		assert.equal(result.output, 'ok');
		const observation = requests[1].at(-1);
		assert.equal(observation.tool_call_id, 'bad');
		assert.equal(JSON.parse(observation.content).error.code, 'GUARDRAIL_BLOCKED');
	});

	it('LangChain 拆分的非法和合法调用按原顺序各回填一次', async () => {
		const { seen, requests, steps } = await runModel([ malformed, valid ]);
		assert.deepEqual(seen, [ { name: 'edit', args: {} } ]);
		assert.deepEqual(steps.filter(s => s.type === 'guardrail').map(s => s.toolCallId), [ 'bad' ]);
		const tools = requests[1].filter(m => m.role === 'tool');
		assert.deepEqual(tools.map(m => [ m.tool_call_id, JSON.parse(m.content).ok ]), [ [ 'bad', false ], [ 'good', true ] ]);
	});

	it('校验关闭时保留 LangChain 原先只处理合法调用的行为', async () => {
		const { seen, requests, steps } = await runModel([ malformed, valid ], { validateArguments: false });
		assert.equal(seen.length, 1);
		assert.equal(guardrailBlocked(steps), false);
		assert.deepEqual(requests[1].filter(m => m.role === 'tool').map(m => m.tool_call_id), [ 'good' ]);
	});

	it('缺少调用 ID 时助手消息、拒绝步骤和观察消息共用同一 ID', async () => {
		const { requests, steps } = await runModel([ { ...valid, id: undefined } ], strict, { type: 'object', required: [ 'mode' ] });
		const blocked = steps.find(s => s.type === 'guardrail');
		assert.ok(blocked.toolCallId);
		assert.equal(requests[1].at(-2).tool_calls[0].id, blocked.toolCallId);
		assert.equal(requests[1].at(-1).tool_call_id, blocked.toolCallId);
	});

	it('自定义模型省略 ID 时不改写原消息，流式拒绝记录与下一轮回填一致', async () => {
		const seen = [];
		const requests = [];
		const original = Object.freeze({ ...malformed, id: undefined });
		class LocalModel {
			async chat(messages) {
				requests.push(messages);
				return requests.length === 1
					? { role: 'assistant', content: '', tool_calls: [ original ] }
					: { role: 'assistant', content: 'ok' };
			}
		}
		const { orchestrator } = createOrchestrator({
			agents: { a: { tools: [ 'edit' ], script: [] } },
			tools: [ operation('edit', seen, {}) ],
			llm: { default: 'local', models: { local: { use: LocalModel } } },
			guardrail: strict
		});
		let blocked;
		for await (const event of orchestrator.streamRun('a', 'go')) {
			if (event.event === 'step' && event.data.type === 'guardrail') { blocked = event.data; }
		}
		assert.deepEqual(seen, []);
		assert.ok(blocked.toolCallId);
		assert.equal(requests[1].at(-2).tool_calls[0].id, blocked.toolCallId);
		assert.equal(requests[1].at(-1).tool_call_id, blocked.toolCallId);
		assert.equal(original.id, undefined);
	});
});
