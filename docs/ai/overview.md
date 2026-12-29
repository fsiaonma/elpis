# AI Agent 总览

这里的 Agent 在应用内执行用户请求。想让编程助手帮你接入已有服务，可以先试试[增加 Agent 的两轮对话](#guide/collaboration.md#给应用增加-agent)。要让两种入口共用一份权限逻辑，参阅 [Core](#guide/core.md)。

<img src="assets/agent-loop.svg" alt="Agent 运行循环" />

Elpis 内置了一套基于 [LangGraph](https://langchain-ai.github.io/langgraphjs/) 的 Agent 运行时，和 Nest 服务跑在同一进程里。以下能力按应用需要配置。

| 你要做的 | 放在哪里 | 文档 |
| --- | --- | --- |
| 接入大模型 | `config` → `ai.llm` | [LLM 接入](#ai/llm.md) |
| 在 Nest 服务里注册工具 | `ToolRegistryService.register()` | [Tool](#ai/tool.md) |
| 定义一个 Agent | `app/agents/*.agent.ts` | [Agent](#ai/agent.md) |
| 给 Agent 写能力函数 | `app/skills/*.skill.ts` | [Skill](#ai/skill.md) |
| 接入外部 MCP 服务 | `config` → `ai.mcp` | [MCP](#ai/mcp.md) |
| 受控执行单次统计或文档解析 | 3.0 内置 `createSandbox` 或已有 `runInSandbox` 适配器 | [Sandbox 受控执行](#ai/sandbox.md) |
| 私有知识库检索 | `config` → `ai.rag` / `ai.embedding` | [RAG](#ai/rag.md) |
| 多轮对话 | 请求携带 `threadId` | [记忆与多轮](#ai/memory.md) |
| 多 Agent 协作 | 工具 `invoke_agent` | [多 Agent](#ai/multi-agent.md) |
| 输入检查与执行前参数校验 | `config` → `ai.guardrail` | [Guardrail](#ai/guardrail.md) |
| 观测、反馈纠错与回归评测 | Trace / Feedback / Eval | [Trace 与 Eval](#ai/trace-eval.md) |
| 前端调用 | `POST /api/ai/agent/run(/stream)` | [HTTP 与流式](#ai/api.md) |

## 运行流程

1. **Guardrail**：检查用户输入，命中规则直接返回一个 `guardrail` 步骤
2. **构建上下文**：`system`（Agent prompt）+ 线程历史 + 本次 `user` 输入
3. **plan**：调用 LLM，把该 Agent 可用的 Skill / Tool 作为 function tools 传给模型
4. **execute** 按需校验并执行模型返回的每个调用，拒绝或失败也会作为结果回填
5. **observe**：把执行结果作为 `tool` 消息加入上下文，回到 plan
6. **final**：模型不再调用工具，或达到 `ai.runtime.maxIterations`，输出最终回答
7. 每一步写入 `steps` 与 Trace，本轮对话写入线程记忆

## Step 类型

| type | 含义 |
| --- | --- |
| `plan` | 模型决策 |
| `skill` | 执行了一个 Skill |
| `tool` | 执行了一个 Tool（内置 / 自定义 / MCP） |
| `observe` | 结果回填 |
| `final` | 最终回答 |
| `guardrail` | 输入或执行参数被拦截 |
| `delegation` | 委派给子 Agent，内含子步骤 `steps` |

## 运行前的准备

从[快速开始](#guide/quick-start.md)接着做时，先移除 `aiRuntime: false` 并重启服务。下面的配置需要应用提供模型密钥，天气数据来自示例函数。使用内置 HTTP 前先读[身份和授权要求](#ai/api.md#接入受信身份)。只想离线体验，可运行[无密钥实践](#guide/ai-maintenance.md)。

**1. 配置模型**

```js
// config/config.local.js
module.exports = {
  ai: {
    llm: {
      default: 'qwen',
      models: {
        qwen: {
          provider: 'openai-compatible',
          baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
          model: 'qwen-plus',
          apiKey: process.env.QWEN_API_KEY,
        },
      },
    },
  },
};
```

**2. 写一个 Skill**

```ts
// app/skills/weather.skill.ts
import type { SkillDefinition } from '@fsiaonma/elpis';

const weather: SkillDefinition = {
  name: 'weather',
  description: '查询城市天气',
  inputSchema: {
    type: 'object',
    properties: { city: { type: 'string', description: '城市名' } },
    required: ['city'],
  },
  async execute(input) {
    const { city } = input as { city: string };
    return { city, weather: '晴', temperature: 26 };
  },
};

export default weather;
```

**3. 写一个 Agent**

```ts
// app/agents/assistant.agent.ts
import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'assistant',
  skills: ['weather'],
  tools: [],
  prompt: '你是生活助手。用户问天气时调用 weather 获取真实数据后再回答。',
};

export default agent;
```

**4. 编译并调用**

```bash
npm run build:modules && npm run dev
```

```js
const res = await $curl({
  url: '/api/ai/agent/run',
  data: { agent: 'assistant', input: '杭州今天天气怎么样？' },
});
console.log(res.data.output, res.data.steps);
```
