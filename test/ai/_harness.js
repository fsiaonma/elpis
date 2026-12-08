// 不连模型的编排器测试脚手架：规划结果按脚本依次给出，Skill / Tool 用内存里的定义。
const { LangGraphOrchestratorService } = require('../../dist/ai/runtime/langgraph/langgraph-orchestrator.service');
const { ExecutorService } = require('../../dist/ai/tool/executor.service');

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
 */
function createOrchestrator({ agents, skills = [], tools = [] }) {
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

	const orchestrator = new LangGraphOrchestratorService(
		{ get: () => undefined },
		{
			get: (name) => agents[name] && {
				name,
				prompt: name,
				skills: agents[name].skills ?? [],
				tools: agents[name].tools ?? []
			}
		},
		planner,
		new ExecutorService({ get: name => skillMap.get(name) }, { get: name => toolMap.get(name) }),
		{ check: () => ({ safe: true }) },
		{
			createRun: () => {
				const runId = `run-${Object.keys(traces).length + 1}`;
				traces[runId] = { steps: [] };
				return runId;
			},
			addStep: (runId, step) => traces[runId].steps.push(step),
			finalize: (runId, output) => { traces[runId].output = output; },
			close: () => undefined
		},
		{
			ensureThread: threadId => threadId || 'thread-auto',
			truncate: messages => messages,
			buildContextMessages: () => [],
			appendTurn: (checkpoint, user, assistant) => ({
				...checkpoint,
				messages: [ ...checkpoint.messages, { role: 'user', content: user }, { role: 'assistant', content: assistant } ]
			})
		},
		{ load: async () => null, save: async () => undefined }
	);

	return { orchestrator, planCalls, traces };
}

/** 取出回填给模型的 tool 消息内容 */
function toolMessages(planCall) {
	return planCall.messages.filter(item => item.role === 'tool').map(item => item.content);
}

module.exports = { call, final, createOrchestrator, toolMessages };
