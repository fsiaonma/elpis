# Sandbox 外部执行接口

**Elpis 提供调用契约。** 应用提供适配器，外部服务负责隔离、授权、执行和回收。框架没有内置隔离环境，不会执行本地命令，也不会在失败时改用 MCP。测试适配器只能验证接口行为。

需要独立的执行服务时，可以试用 [Elpis Sandbox](https://fsiaonma.github.io/elpis-sandbox/)（v0.4.0 预览版）。它在一次性 Linux 容器中运行已登记的任务，限制执行时间、CPU、内存和输出，单独确认资源回收。可先在[在线实验室](https://fsiaonma.github.io/elpis-sandbox/demo/#playground)模拟延迟统计或简历解析。真实执行仅限本机合成样本，参见 [GitHub 仓库](https://github.com/fsiaonma/elpis-sandbox)和[部署指南](https://github.com/fsiaonma/elpis-sandbox/blob/main/docs/console.md)。

以下用简历工作室举例。现有 [MCP](#ai/mcp.md) 示例用常驻 Python 进程处理 `parse_resume(file_path)`。stdio 子进程继承宿主环境，单次 RPC 超时只结束请求等待。若要求每次解析只能读一份文档、限制资源并在完成后回收，可以从 Skill 显式调用 `runInSandbox`。

## 在 Skill 中使用

服务端先校验用户对文档的访问权限，取得外部服务可识别的短期引用。用 `run` 或 `streamRun` 的 `context` 传递它，避免把宿主路径、文件内容或凭证写入模型参数。

```ts
await orchestrator.run('resume-analyst', '解析本次上传的简历', {
  context: { documentRef: authorizedDocumentRef },
  signal: controller.signal,
});
```

下面的 `documentAdapter` 由业务项目实现。模型只触发 Skill，操作名、引用和资源预算由服务端决定。示例中的 8192 字节是框架侧的摘要上限；接入 Elpis Sandbox 时，适配器应按执行端固定预算提交任务（输出上限 256 KiB），并在返回模型前另行限制摘要大小。

```ts
// app/skills/parse-document.skill.ts
import { runInSandbox, type SkillDefinition } from '@fsiaonma/elpis/nest';
import { documentAdapter } from '../document-adapter';

export default {
  name: 'parse-document',
  description: '解析本次已授权的文档并返回摘要',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  async execute(_args, ctx) {
    const inputRef = ctx.context?.documentRef;
    if (typeof inputRef !== 'string') throw new Error('缺少已授权的文档引用');
    return runInSandbox(documentAdapter, {
      operation: 'parse_resume',
      inputRef,
      runId: ctx.runId,
      signal: ctx.signal,
      limits: { timeoutMs: 15000, cpuTimeMs: 5000, memoryMb: 256, maxOutputBytes: 8192 },
      cleanupTimeoutMs: 1000,
    });
  },
} satisfies SkillDefinition;
```

将 `parse-document` 加入目标 Agent 的 `skills`。如果该 Agent 必须走外部隔离路径，请从它的 `tools` 中移除原 `parse_resume`，同时移除不再使用的本地解析器配置。注册 Skill 本身不会关闭已配置的 MCP 服务。现有应用不使用该接口时无需改动。

## 适配器职责

```ts
import type { SandboxAdapter, SandboxRequest } from '@fsiaonma/elpis/nest';

// documentClient 由应用提供，负责服务鉴权、传输和响应大小限制。
export const documentAdapter: SandboxAdapter = {
  execute(request: SandboxRequest, signal: AbortSignal) {
    return documentClient.parse(request, signal); // Promise<string>
  },
  cleanup(executionId: string, signal: AbortSignal) {
    return documentClient.release(executionId, signal); // Promise<void>
  },
};
```

- 每次分派生成唯一的 `executionId`。同一次 Agent 运行内的并发调用共用 `runId`，清理时必须使用各自的 `executionId`。委派的 Skill 可传子运行 ID。Job 可省略 `runId` 并传入 `ctx.signal`。
- 分派前框架会读取并绑定本次调用的 `execute` 和 `cleanup`。方法缺失或读取失败时返回固定的适配器配置错误，不分派任务。运行期间替换方法只影响后续调用。
- 请求只含 `executionId`、可选 `runId`、`operation`、`inputRef` 和 `limits`。传入的三个标识只接受非空英文字母、数字、下划线和连字符。外部服务应校验引用归属、有效期及允许的操作，按需授予单份文档的只读访问权限。
- 四个限额均为正安全整数。外部服务实施总时限 `timeoutMs`、CPU 时间 `cpuTimeMs`、内存 `memoryMb` 及输出 `maxOutputBytes` 限制，并负责文件、网络和进程隔离。无法满足要求时应拒绝执行。
- 适配器只返回可进入 Trace 和模型上下文的文本摘要。框架收到完整文本后才检查 UTF-8 字节数，适配器还需在读取响应时限制累计字节数。原始输入、模型参数和成功返回值仍遵循现有 Trace 规则。

## 超时、取消和清理

执行和清理分别限时，`timeoutMs` 和 `cleanupTimeoutMs` 上限均为 2147483647 毫秒，后者默认 1000 毫秒。参数无效或预先取消时不分派。分派后无论执行结果如何，框架都会等待一次独立的清理请求。取消发生在清理期间时，清理继续，执行结果丢弃。

框架超时后中止对应信号并结束等待。执行和清理返回时还会按各自的实际耗时复核时限。即使事件循环繁忙导致定时器延迟，超时结果也会被丢弃。JavaScript 定时器无法抢占阻塞进程的同步调用，适配器应使用异步通信。外部服务应支持按执行 ID 幂等终止和回收，处理清理先于启动到达、任务迟到及网络中断，并设置独立的到期回收机制。

在 [Job](#server/job.md) 中运行时，外层 Job 超时或取消可能先于清理完成。设置 Job 时限时应为清理留出时间。任务进程退出后仍需外部服务执行到期回收。

| `SandboxError.code` | 含义 |
| --- | --- |
| `SANDBOX_ABORTED` / `SANDBOX_TIMEOUT` | 调用方取消 / 执行超时 |
| `SANDBOX_EXECUTION_FAILED` | 适配器执行失败 |
| `SANDBOX_INVALID_OUTPUT` / `SANDBOX_OUTPUT_LIMIT` | 返回非文本 / 超出字节上限 |
| `SANDBOX_CLEANUP_FAILED` / `SANDBOX_CLEANUP_TIMEOUT` | 清理失败 / 清理超时 |

执行和清理同时失败时，`code` 保留执行原因，`cleanupCode` 标记清理问题。若执行成功后在清理期间收到取消，清理又失败或超时，`code` 为 `SANDBOX_ABORTED`，`cleanupCode` 仍可查询。

适配器收到的中止原因与调用方收到的异常相互独立。未捕获的 Skill 异常沿用 `SKILL_ERROR`，消息包含上述固定错误码。取消整个 Agent 运行仍由编排器抛出 `AgentRunAbortedError`。
