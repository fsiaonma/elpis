# HTTP 与流式接口

所有接口前缀 `/api/ai`，需要签名（浏览器中用 `$curl` 或自行带签名头）。

## 接口列表

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/agent/run` | 同步运行 |
| `POST` | `/agent/run/stream` | SSE 流式运行 |
| `GET` | `/agent/list` | Agent 列表 |
| `GET` | `/agent/graph` | 运行图结构 |
| `GET` | `/agent/config` | `{ threadEnabled }` |
| `GET` | `/tool/list` | Tool 列表 |
| `GET` | `/trace/:runId` | 运行记录 |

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
      { "type": "final", "iteration": 1, "output": "jd 项目是京东电商系统……" }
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
| 运行异常（模型报错等） | `50000`，`message` 为错误原因 |

## 流式运行（SSE）

请求体与同步接口一致，响应为 `text/event-stream`。以下示例与上面的同步响应都只展示部分步骤字段。示例中模型直接回答，无需调用工具。

```text
event: step
data: {"type":"plan","iteration":1,"startedAt":1793577600000,"endedAt":1793577600125}

event: delta
data: {"content":"jd 项目是京东电商系统……"}

event: step
data: {"type":"final","iteration":1,"output":"jd 项目是京东电商系统……"}

event: done
data: {"success":true,"data":{"runId":"6f1c…","output":"jd 项目是京东电商系统……","steps":[{"type":"plan","iteration":1,"startedAt":1793577600000,"endedAt":1793577600125},{"type":"final","iteration":1,"output":"jd 项目是京东电商系统……"}],"threadId":"a2b3…"},"metadata":{}}
```

| event | data |
| --- | --- |
| `step` | 一个 Step，可用于实时展示「正在调用 xxx 工具」 |
| `delta` | `{ content }` 回答内容 |
| `done` | `{ success, data: RunResult }`；出错时为 `{ success: false, message, code }` |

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
    body: JSON.stringify({ agent, input, threadId }),
    signal,
  });

  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);

      const event = /^event: (.*)$/m.exec(block)?.[1];
      const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? 'null');

      if (event === 'step') onStep?.(data);
      if (event === 'delta') onDelta?.(data.content);
      if (event === 'done') onDone?.(data);
    }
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
    onDone: (res) => { if (res.success) threadId.value = res.data.threadId; },
  });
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
| `threadId` | 与直接传字符串等价 |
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
