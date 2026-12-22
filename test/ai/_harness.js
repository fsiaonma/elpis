// 不连模型的编排器测试脚手架：规划结果按脚本依次给出，Skill / Tool 用内存里的定义。
const { LangGraphOrchestratorService } = require('../../dist/ai/runtime/langgraph/langgraph-orchestrator.service');
const { LangChainPlannerService } = require('../../dist/ai/runtime/langchain/langchain-planner.service');
const { ExecutorService } = require('../../dist/ai/tool/executor.service');
const { GuardrailService } = require('../../dist/ai/guardrail/guardrail.service');
const { CheckpointService } = require('../../dist/ai/memory/checkpoint.service');
const { ThreadService } = require('../../dist/ai/memory/thread.service');

/** 规划一次 Skill / Tool 调用 */
function call(type, name, args, usage) {
	const id = `call-${Math.random().toString(36).slice(2)}`;
	return {
		action: { type, name, args },
		toolCallId: id,
		response: {
			role: 'assistant',
			content: '',
			tool_calls: [ { id, type: 'function', function: { name, arguments: JSON.stringify(args ?? {}) } } ]
		},
		...(usage ? { usage } : {})
	};
}

/** 规划结束并给出最终回答 */
function final(output, usage) {
	return {
		action: { type: 'final', output },
		response: { role: 'assistant', content: output },
		...(usage ? { usage } : {})
	};
}

/**
 * @params agents { [agentName]: { skills, tools, script: PlanResult[] } }
 * @params skills SkillDefinition[]
 * @params tools ToolDefinition[]
 * @params guardrail ai.guardrail 配置
 * @params traceService 可选的真实 Trace 服务，默认只记录在内存中
 * @params llm 可选的本地模型配置，提供时走真实规划器
 * @params runtime 可选的 ai.runtime 配置
 * @params memoryStore 可选的记忆存储，提供时使用真实线程和检查点服务
 */
function createOrchestrator({ agents, skills = [], tools = [], guardrail, traceService, llm, runtime, memoryStore }) {
	const skillMap = new Map(skills.map(item => [ item.name, item ]));
	const toolMap = new Map(tools.map(item => [ item.name, item ]));
	const scripts = {};
	const planCalls = [];
	const traces = {};
	Object.keys(agents).forEach(name => { scripts[name] = [ ...agents[name].script ]; });

	const planner = {
		async plan(messages, context) {
			// 用 system prompt 认出当前是哪个 Agent 在规划
			const agentName = messages[0].content;
			planCalls.push({ agentName, messages, context });
			const next = scripts[agentName].shift();
			if (!next) { throw new Error(`no scripted plan left for ${agentName}`); }
			return typeof next === 'function' ? next(messages, context) : next;
		}
	};

	const config = { get: key => key === 'ai' ? { guardrail, llm, runtime } : undefined };
	const scanner = { get: name => skillMap.get(name) };
	const registry = { get: name => toolMap.get(name) };
	const guardrailService = new GuardrailService(config);
	const orchestrator = new LangGraphOrchestratorService(
		config,
		{
			get: (name) => agents[name] && {
				name,
				prompt: name,
				skills: agents[name].skills ?? [],
				tools: agents[name].tools ?? []
			}
		},
		llm ? new LangChainPlannerService(config, scanner, registry) : planner,
		new ExecutorService(scanner, registry, guardrailService),
		guardrailService,
		traceService ?? {
			createRun: ({ agentName, input }) => {
				const runId = `run-${Object.keys(traces).length + 1}`;
				traces[runId] = { runId, agentName, input, steps: [] };
				return runId;
			},
			addStep: (runId, step) => traces[runId].steps.push(step),
			finalize: (runId, output) => { traces[runId].output = output; },
			close: () => undefined
		},
		memoryStore ? new ThreadService(config) : {
			ensureThread: threadId => threadId || 'thread-auto',
			truncate: messages => messages,
			buildContextMessages: () => [],
			appendTurn: (checkpoint, user, assistant) => ({
				...checkpoint,
				messages: [ ...checkpoint.messages, { role: 'user', content: user }, { role: 'assistant', content: assistant } ]
			})
		},
		memoryStore ? new CheckpointService(memoryStore) : { load: async () => null, save: async () => undefined }
	);

	return { orchestrator, planCalls, traces };
}

/** 取出回填给模型的 tool 消息内容 */
function toolMessages(planCall) {
	return planCall.messages.filter(item => item.role === 'tool').map(item => item.content);
}

module.exports = { call, final, createOrchestrator, toolMessages };
