# HTTP 与流式接口

所有接口前缀 `/api/ai`，需要签名（浏览器中用 `$curl` 或自行带签名头）。

## 接入受信身份

从 Elpis 3.0 起，在应用的 `config/config.default.js` 中提供 `ai.access`。保留原有签名校验。登录中间件应先验证会话并写入服务端身份，授权策略不能根据请求体中的 `context`、`scope`、模型参数或仅凭签名推断用户。以下示例中的 `req.user` 与 `canReadStock` 由应用负责。

```js
module.exports = {
  ai: {
    async access(req) {
      const user = req.user;
      if (!user || user.canReadStock !== true) return null;
      const { tenantId, subjectId, permissionVersion } = user;
      if (![tenantId, subjectId, permissionVersion].every(v => typeof v === 'string' && v.trim())) return null;
      return {
        scope: JSON.stringify([tenantId, subjectId, permissionVersion]),
        context: { tenantId, subjectId },
        authorize(action) {
          if (action.type === 'agent' || action.type === 'run') return action.agent === 'clerk';
          if (action.type === 'skill') return action.agent === 'clerk' && action.name === 'read-stock';
          return action.type === 'trace'; // 框架还会核实运行 ID 和归属
        },
        present(answer) {
          return ['有库存', '无库存'].includes(answer) ? answer : '请联系库存管理员';
        },
      };
    },
  },
};
```

- 身份解析失败或授权未明确返回 `true` 时拒绝。列表按 `agent`、`tool-info` 只返回允许查看的名称。根运行按 `run` 核实 Agent 与外部线程 ID。内部会话按范围、Agent 和线程分开，HTTP 继续使用原外部线程 ID。权限变更时更新范围。不要把密钥、令牌或整份请求当作上下文。
- 每个 Agent 在规划前按 `skill`、`tool` 收窄原动作集合。委派要求父级获准使用 `invoke_agent`，并对目标 `delegate` 返回允许。子运行沿用同一范围与 Skill 上下文，重新核准动作。操作许可不能代替业务对象级授权，Skill 仍需从受信身份核实每次读取。
- `present` 仅返回本用户可以查看的字符串。同步回答、SSE 的整段 `delta` 和 `done` 都使用投影。步骤只提供必要的类型、轮次、时间、操作名、状态、固定错误与委派标识。查阅子运行需另行授权。返回结果不含私有提示、规划内容、调用参数、结果、观察文本或原始异常。
- 非本地环境没有策略时，内置 AI 运行及列表拒绝访问。仅 `_ENV=local` 且未配置策略时保留单轮演示，不接受已有线程 ID，不提供 HTTP 历史读取。演示使用原回答和 Agent 原动作集合，只能在受控本机用公开样例。图结构与线程开关接口仍按原 Guard 处理。
- 服务端可从公开入口导入 `AiAccessResolver`、`AiHttpAccess`、`AiAction` 和 `RunAccess` 类型。自建路由和 Job 需自行校验身份、投影输出并控制完整 Trace 的访问。

## 接口列表

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/agent/run` | 同步运行 |
| `POST` | `/agent/run/stream` | SSE 流式运行 |
| `GET` | `/agent/list` | Agent 列表 |
| `GET` | `/agent/graph` | 运行图结构 |
| `GET` | `/agent/config` | `{ threadEnabled }` |
| `GET` | `/tool/list` | Tool 列表 |
| `GET` | `/trace/:runId` | 获准的运行摘要，详见[持久化状态](#ai/trace-eval.md) |

## 同步运行

```http
POST /api/ai/agent/run
Content-Type: application/json

{ "agent": "project-assistant", "input": "查询 jd 项目配置", "threadId": "可选" }
```

```json
{
  "success": true,
  "data": {
    "runId": "6f1c…",
    "output": "jd 项目是京东电商系统……",
    "steps": [
      { "type": "plan", "iteration": 1, "startedAt": 1793577600000, "endedAt": 1793577600125 },
      { "type": "final", "iteration": 1 }
    ],
    "threadId": "a2b3…"
  },
  "metadata": {}
}
```

| 错误 | code |
| --- | --- |
| 未传 `agent` | `442` |
| Agent 不存在 | `40401` |
| 访问被拒 | `40301` |
| 运行异常或回答投影失败 | `50000`，固定提示 |

## 流式运行（SSE）

请求体与同步接口一致，响应为 `text/event-stream`。以下示例与上面的同步响应都只展示部分步骤字段。示例中模型直接回答，无需调用工具。

```text
event: step
data: {"type":"plan","iteration":1,"startedAt":1793577600000,"endedAt":1793577600125}

event: delta
data: {"content":"jd 项目是京东电商系统……"}

event: step
data: {"type":"final","iteration":1}

event: done
data: {"success":true,"data":{"runId":"6f1c…","output":"jd 项目是京东电商系统……","steps":[{"type":"plan","iteration":1,"startedAt":1793577600000,"endedAt":1793577600125},{"type":"final","iteration":1}],"threadId":"a2b3…"},"metadata":{}}
```

| event | data |
| --- | --- |
| `step` | 公开的步骤摘要，可展示获准的本层工具名称 |
| `delta` | `{ content }` 回答内容 |
| `done` | 成功时为 `{ success: true, data }`，含筛选后的回答与步骤摘要。出错时为 `{ success: false, message, code }` |

### 连接与终态

- 内置 SSE 在取得身份后发送响应头。许可判定仍可能拒绝运行，HTTP 状态或收到第一帧都不能证明操作成功。已授权的计划与执行步骤即时发送。完整回答的 `delta` 及后续最终步骤等到编排器完成会话提交后才发出。会话提交失败返回失败的 `done`，此前的业务动作可能已发生。进程内 `streamRun` 的事件顺序保持不变。
- 写缓冲区满时等待 `drain`。传输失败时连接可能在任何帧中间断开，不重复发送终态。未收到完整的 `done` 时保留未知状态，先核实业务记录，避免自动重试有副作用的请求。不能从客户端断开推断业务回滚或 Trace 已保存。
- 用户列表、回答及 Trace 摘要使用 `private, no-store`。SSE 还设置 `no-transform` 和 `X-Accel-Buffering: no`。Nginx 部署需检查是否忽略该头、签名头中的下划线能否转发、断开能否传给上游以及空闲超时。按实际代理链测试，调用方和应用对认证、模型与存储设置独立时限。

### 前端消费

浏览器 `EventSource` 不支持 POST，使用 `fetch` + `ReadableStream`：

```js
import md5 from 'md5';

function signedHeaders() {
  const st = Date.now();
  return {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    s_t: String(st),
    s_sign: md5(`${SIGN_KEY}_${st}`),   // 与 $curl 相同的签名 key
  };
}

export async function runAgentStream({ agent, input, threadId, onStep, onDelta, onDone, signal }) {
  const resp = await fetch('/api/ai/agent/run/stream', {
    method: 'POST',
    headers: signedHeaders(),
    credentials: 'include',
    redirect: 'error',
    body: JSON.stringify({ agent, input, threadId }),
    signal,
  });

  // 签名、参数或业务 Guard 可在进入 SSE 前返回普通 JSON。
  const type = resp.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type === 'application/json') {
    const result = await resp.json();
    if (result?.success === false) return onDone?.(result);
  }
  if (!resp.ok || type !== 'text/event-stream' || !resp.body) {
    throw new Error('Unexpected response (HTTP ' + resp.status + ')');
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Stream ended before done');
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const event = /^event: (.*)$/m.exec(block)?.[1];
        const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? 'null');
        if (event === 'step') onStep?.(data);
        if (event === 'delta') onDelta?.(data.content);
        if (event === 'done') {
          if (typeof data?.success !== 'boolean') throw new Error('Invalid end of stream');
          return onDone?.(data);
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
```

```vue
<script setup>
import { ref } from 'vue';
import { runAgentStream } from './sse-client';

const steps = ref([]);
const answer = ref('');
const threadId = ref();

const send = (text) => {
  steps.value = [];
  answer.value = '';
  runAgentStream({
    agent: 'project-assistant',
    input: text,
    threadId: threadId.value,
    onStep: (s) => steps.value.push(s),
    onDelta: (c) => (answer.value = c),
    onDone: (res) => {
      if (res.success) threadId.value = res.data.threadId;
      else answer.value = '请求未完成，请核对权限或运行状态';
    },
  }).catch(() => { answer.value = '连接中断，请先核实操作结果'; });
};
</script>
```

## 服务端调用

在 Nest Service 中直接调用编排器，不经过 HTTP。`LangGraphOrchestratorService` 从 `@fsiaonma/elpis/nest` 导入，实例通过 `ModuleRef` 获取：

```ts
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { LangGraphOrchestratorService } from '@fsiaonma/elpis/nest';

@Injectable()
export class ResumeService {
  constructor(private readonly moduleRef: ModuleRef) {}

  private get orchestrator(): LangGraphOrchestratorService {
    return this.moduleRef.get(LangGraphOrchestratorService, { strict: false });
  }

  async analyze(resumeId: string) {
    const result = await this.orchestrator.run('studio-supervisor', { resumeId });
    return { output: result.output, runId: result.runId };
  }
}
```

### 运行参数

`run` 与 `streamRun` 的第三个参数可以是 `threadId` 字符串，也可以是一个对象：

```ts
const controller = new AbortController();

const result = await this.orchestrator.run('studio-supervisor', { resumeId }, {
  threadId,                       // 可选，多轮对话的会话 id
  context: { resumeId, userId },  // 可选，原样传给本次运行里的每个 Skill
  signal: controller.signal,      // 可选，用于取消
});
```

| 字段 | 说明 |
| --- | --- |
| `threadId` | 未绑定范围时与直接传字符串等价 |
| `access` | 可选，传入服务端确定的 `{ scope, authorize }`。服务端直接调用保留完整结果，应用自行投影 |
| `context` | 调用方上下文。Skill 在 `ctx.context` 里读取；被委派的 Agent 沿用同一份 |
| `signal` | 取消信号，见下 |

### 取消运行

调用 `controller.abort()` 后，框架会在规划、执行、处理执行结果和提交回答前检查取消状态。`run` / `streamRun` 抛出 `AgentRunAbortedError`（`code` 为 `RUN_ABORTED`）。即使在最后一轮执行时取消，也不会把迭代上限提示写入对话。Trace 保留已经发生的步骤，取消输出为 `Run aborted.`。已经提交给存储的写入无法通过取消撤销。

在服务端直接消费 `streamRun` 时，提前 `break` 或调用迭代器的 `return()` 会停止该流的后续规划，等待已分派的操作收尾，不写入本轮记忆。传入 `signal` 时，Skill 收到同时响应调用方取消与流关闭的信号。关闭一条流不会中止调用方的控制器。未传 `signal` 时，Skill 的上下文字段保持原样。无法响应取消的业务操作仍需自行设置超时。

```ts
import { AgentRunAbortedError } from '@fsiaonma/elpis/nest';

try {
  await this.orchestrator.run('studio-supervisor', input, { signal });
} catch (error) {
  if (error instanceof AgentRunAbortedError) {
    // 已取消，error.runId 可用于查看 Trace
  }
}
```

### 模型用量

模型服务返回用量时，每个 `plan` 步骤带 `usage`，`RunResult.usage` 是本次运行（含被委派的 Agent）的合计。模型服务不返回用量时，这两处都没有 `usage` 字段。

## 类型

```ts
interface RunResult {
  runId: string;
  output: string;
  steps: Step[];
  threadId: string;
  usage?: LlmUsage;   // 模型服务返回用量时才有
}

interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

interface RunOptions {
  threadId?: string;
  context?: Record<string, unknown>;
  signal?: AbortSignal;
}

interface Step {
  type: 'plan' | 'skill' | 'tool' | 'observe' | 'final' | 'guardrail' | 'delegation';
  iteration: number;
  agent?: string;
  childRunId?: string;
  steps?: Step[];
  [key: string]: unknown;
}

type AgentStreamEvent =
  | { event: 'delta'; data: { content: string } }
  | { event: 'step'; data: Step }
  | { event: 'done'; data: RunResult };
```
