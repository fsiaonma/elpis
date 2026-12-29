# 多 Agent 协作

通过内置工具 `invoke_agent`，一个 Agent 可以把子任务委派给另一个 Agent，形成 **Supervisor → Worker** 结构。

```text
task-supervisor
 ├─ invoke_agent → record-reader   （读取已授权记录）
 ├─ invoke_agent → report-writer      （汇总公开字段）
 └─ 汇总输出
```

使用内置 HTTP 时，父级需要获准使用 `invoke_agent`，并取得委派给目标 Agent 的许可。子运行沿用受信身份，重新检查可用动作。下面的 Worker 和 Skill 由应用提供，仍需核实每次读取的对象权限。

## 定义 Supervisor

```ts
// app/agents/task-supervisor.agent.ts
import type { AgentDefinition } from '@fsiaonma/elpis';
import prompt from '../prompts/task-supervisor.prompt';

// 只负责调度，不直接干活
const agent: AgentDefinition = {
  name: 'task-supervisor',
  skills: [],
  tools: ['invoke_agent'],
  model: 'qwen',
  prompt,
};

export default agent;
```

```ts
// app/prompts/task-supervisor.prompt.ts
export default `你负责调度查询和汇总任务。
1. 调用 invoke_agent，agent=record-reader，input 为记录 ID，取得获准返回的数据。
2. 调用 invoke_agent，agent=report-writer，input 为上一步返回的 JSON。
3. 汇总两者结果，用中文输出结论与理由。`;
```

## 定义 Worker

Worker 就是普通 Agent，拥有各自的 Skill / Tool：

```ts
const agent: AgentDefinition = {
  name: 'record-reader',
  skills: ['read-record'],
  tools: ['retrieve'],
  prompt: '...',
};
```

## invoke_agent

| 入参 | 说明 |
| --- | --- |
| `agent` | 目标 Agent 名 |
| `input` | 传给子 Agent 的输入（对象会被 JSON 序列化） |

返回 `{ runId, output }`，失败时返回 `{ ok: false, error: { code, message } }`：

| code | 原因 |
| --- | --- |
| `DELEGATION_DEPTH_EXCEEDED` | 超过 `ai.runtime.maxDelegationDepth`（默认 2） |
| `DELEGATION_CYCLE` | 目标 Agent 已在调用栈上（防止 A → B → A） |
| `AGENT_NOT_FOUND` | 目标 Agent 不存在 |
| `GUARDRAIL_BLOCKED` | 委派输入命中 Guardrail |

## 观测

- 从服务端显式调用 `run` 或 `streamRun` 会启动独立运行。即使在 Skill 里调用，新运行的事件、步骤和用量也独立记录。要把子步骤纳入父运行，请使用 `invoke_agent`
- 每个 Agent 只记录直接委派。A → B → C 时，C 的委派放在 B 的 `steps` 中。运行结果与落盘 Trace 使用相同的层级
- `type: 'delegation'` 步骤包含 `agent`、`childRunId`、`steps` 和 `startedAt`。状态 `status` 从 `running` 变为 `done`（完成）、`failed`（抛错）或 `aborted`（取消），结束时记录 `endedAt`
- 服务端 `streamRun` 转发子步骤并带上 `agent` 与 `parentRunId`。内置 HTTP 只公开必要的运行元数据。父步骤不展开子树，子运行须按其 ID 单独核准
- 子 Agent 有独立的 Trace，获准后可通过 `GET /api/ai/trace/:childRunId` 查看摘要。抛错时保留已有步骤，不填充 `output`。取消时沿用 `Run aborted.`

## 建议

- Supervisor 的 prompt 写清楚顺序与数据如何在 Worker 之间传递
- Worker 职责单一，输出结构化，便于下一个 Worker 使用
- 调度链路较长时适当调大 `ai.runtime.maxIterations`
