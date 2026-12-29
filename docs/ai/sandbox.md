# Sandbox 受控执行

从 3.0 起，服务端可用 `createSandbox` 登记一个固定程序。每次调用先按真实身份取得获准输入，再启动一次性 Linux 容器。普通服务、Job 和 Skill 可调用同一个任务。无需其他 Elpis 工程、常驻沙箱服务或大模型。已有 2.2 应用可以继续使用下文的 `runInSandbox` 适配器。

## 需要单独限制程序资源时再用

固定程序要处理受限输入时，先在服务端登记任务和取数规则。普通查询可直接用 [Core](#guide/core.md)。只有显式调用才进入沙箱，同一 Agent 的其他步骤仍在原环境执行。

## 交给编程助手

```text
只读检查 count_slow 的输入授权、镜像来源、超时、输出上限与回收判据。只运行下方拒绝示例。不拉取镜像、不启容器、不运行宿主命令。发现授权放行或回执泄露时立即停止。
```

先在已安装 Elpis 的空应用保存下面的 `deny.cjs`，运行 `node deny.cjs`。占位镜像只用于验证拒绝路径。授权器返回 `null`，预期 `SANDBOX_FORBIDDEN`，无需安装 Docker。

```js
// deny.cjs
const assert = require('node:assert/strict');
const { createSandbox } = require('@fsiaonma/elpis/nest');
const sandbox = createSandbox([{
  operation: 'count_slow', image: 'sha256:' + 'a'.repeat(64),
  command: ['/usr/local/bin/node', '-v'],
  limits: { timeoutMs: 8000, cpuTimeMs: 2000, memoryMb: 128,
    maxInputBytes: 256, maxOutputBytes: 64 },
  authorize: () => null
}]);
sandbox.run({ operation: 'count_slow', inputRef: 'sample-1' }, {}).then(result => {
  assert.equal(result.ok, false);
  assert.equal(result.receipt.code, 'SANDBOX_FORBIDDEN');
  console.log(result.receipt.code);
}).catch(error => { console.error(error); process.exitCode = 1; });
```

这条检查只覆盖前置拒绝。成功执行需要受信镜像与本机引擎。保留回执，通过 `runId` 关联 [Observe](#guide/observe.md) 的执行记录，输出仍需业务验收。

[查字段与排错](#guide/maintenance-reference.md#sandbox)

## 内置任务示例

下面演示对一份合成样本统计超过 200 毫秒的记录数。先由运维人员审核本地 Node 镜像，固定完整的 `sha256:` 镜像 ID 作为服务配置。示例程序通过标准输入读取 JSON。镜像内无需安装 Elpis。

```ts
// app/latency.ts
import { createSandbox, type SandboxReceipt } from '@fsiaonma/elpis/nest';

type Caller = { userId: string };

export function createLatencyCheck(image: string, save: (r: SandboxReceipt) => Promise<void>) {
  const sandbox = createSandbox<Caller>([{
    operation: 'count_slow',
    image,
    command: ['/usr/local/bin/node', '-e', `
      const values = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
      console.log(values.filter(n => n > 200).length);
    `],
    limits: {
      timeoutMs: 8000, cpuTimeMs: 2000, memoryMb: 128,
      maxInputBytes: 256, maxOutputBytes: 64,
    },
    authorize(ref, caller) {
      if (ref !== 'sample-1' || caller.userId !== 'sample-owner') return null;
      return JSON.stringify([72, 153, 198, 200, 201, 140]);
    },
  }]);

  return async (caller: Caller, runId?: string, signal?: AbortSignal) => {
    const result = await sandbox.run({
      operation: 'count_slow', inputRef: 'sample-1', runId, signal,
    }, caller);
    await save(result.receipt);
    if (!result.ok) throw new Error(result.receipt.code);
    if (!/^[0-6]$/.test(result.output.trim())) throw new Error('统计结果无效');
    return { over200: Number(result.output) };
  };
}
```

合法调用得到 `{ over200: 1 }`。200 毫秒恰好在边界上。应用传入已鉴权的身份和受保护的回执存储函数。在 Skill 中将 `ctx.runId` 和 `ctx.signal` 传给该函数，向模型只返回审核过的字段。把身份、操作、镜像和命令放在服务端，不允许模型指定。普通任务无需构造 Agent。

- `authorize(inputRef, caller, signal)` 每次检查所有权、权限、时效和数据大小。可异步返回字符串、独占的 `Uint8Array` 或 `null`。授权器在应用内执行，需自行限制读取量、处理取消。不要把 `inputRef` 拼接成路径。引用和可选的 `runId` 只接受字母、数字、下划线和连字符，使用无敏感信息的标识。
- `createSandbox` 的第二个参数可指定本机绝对路径 `dockerPath`、`socketPath`。默认从可信 PATH 查找 Docker CLI，使用 `/var/run/docker.sock`。导入和登记不启动 Docker。执行要求本机 Linux 容器引擎和已缓存的受信镜像。镜像带挂载时拒绝启动。全程禁止拉取镜像、改在宿主机运行任务或回退到 MCP。
- 程序以 UID/GID 65534 运行，禁用外部网络、特权和健康检查，只读根文件系统，移除 Linux capabilities，启用 no-new-privileges 和 [Docker 内置 seccomp 过滤](https://docs.docker.com/engine/security/seccomp/)。禁止把宿主目录和 Docker 套接字挂入任务。只登记已审查的程序和参数。镜像内自身的文件、环境变量仍可见，不能放密钥。
- 时间从授权开始计算，包含容器初始化和结果检查。内存以 MiB 限制，禁用额外交换空间，进程上限 32。按总时限将 CPU 预算保守换算为每 100 毫秒的[调度配额](https://docs.docker.com/engine/containers/resource_constraints/)，另设向上取整到秒的每进程 CPU 上限。回执记录配置值，无法据此得出实际 CPU 耗时。登记时内存至少 6 MiB，每周期配额至少 1000 微秒。
- 输入和输出分别按字节限制。标准输出与标准错误合计计量。成功时仅返回 UTF-8 标准输出，应用仍需校验内容。原始输出、异常和输入引用均不写入回执。框架不自动将结果送进模型或写入 Trace。

## 核对内置任务的回执

`result.ok` 为真才有 `output`。每次实际分派生成独立 `executionId`，可按同一 `runId` 串联多个任务。登记阶段的配置错误会直接抛出。分派前拒绝时只返回最小状态和原因。

| 观察值 | 应用应如何处理 |
| --- | --- |
| `blocked` | 核实任务名、输入引用、调用身份或输入大小。常见原因有 `SANDBOX_UNKNOWN_TASK`、`SANDBOX_INVALID_REQUEST`、`SANDBOX_FORBIDDEN`、`SANDBOX_INPUT_LIMIT`。预取消会返回 `SANDBOX_ABORTED` |
| `failed` | 核对 `code` 和 `cleanupCode`。引擎不可用或缺少必要限制时返回 `SANDBOX_UNAVAILABLE`。其余错误码见下表 |
| `succeeded` | 程序正常退出，输出检查及回收已完成。仍需独立验证业务结果 |
| `cleanup` | `not-needed` 表示未请求创建。成功移除并复查标签后为 `confirmed`。无法确认则为 `unconfirmed`，即使执行成功也不提供输出 |

清理独立计时，内置任务的 `cleanupTimeoutMs` 默认 5000 毫秒。应用遇到未确认清理时按 `elpis.execution=<executionId>` 标签在同一引擎查验并告警。宿主进程崩溃或 Docker 失联时需要运维回收。为 Docker 套接字和执行服务设置访问边界，不向普通用户暴露 Docker API。这条路径仅用于受信任务处理受限输入，未认证可承载任意敌对代码。其他工具、MCP 和普通 Skill 的执行环境保持原样。

## 兼容 2.2 的外部适配器

应用也可自行提供 `SandboxAdapter`。以下示例的授权、实际限额、隔离和回收由适配器及其后端实现，使用 `runInSandbox` 时不会自动启用上述容器。

以下用文档解析举例。 [MCP](#ai/mcp.md) 示例用常驻 Python 进程处理 `parse_document(file_path)`。stdio 子进程继承宿主环境，单次 RPC 超时只结束请求等待。若要求每次解析只能读一份文档、限制资源并在完成后回收，可以从 Skill 显式调用 `runInSandbox`。

### 在 Skill 中使用适配器

服务端先校验用户对文档的访问权限，取得外部服务可识别的短期引用。用 `run` 或 `streamRun` 的 `context` 传递它，避免把宿主路径、文件内容或凭证写入模型参数。

```ts
await orchestrator.run('document-reader', '解析本次上传的文档', {
  context: { documentRef: authorizedDocumentRef },
  signal: controller.signal,
});
```

下面的 `documentAdapter` 由业务项目实现。模型只触发 Skill，操作名、引用和资源预算由服务端决定。此处将摘要限制在 8192 字节，适配器也应在读取过程中限制流量。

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
      operation: 'parse_document',
      inputRef,
      runId: ctx.runId,
      signal: ctx.signal,
      limits: { timeoutMs: 15000, cpuTimeMs: 5000, memoryMb: 256, maxOutputBytes: 8192 },
      cleanupTimeoutMs: 1000,
    });
  },
} satisfies SkillDefinition;
```

将 `parse-document` 加入目标 Agent 的 `skills`。如果该 Agent 必须走外部隔离路径，请从它的 `tools` 中移除原 `parse_document`，同时移除不再使用的本地解析器配置。注册 Skill 本身不会关闭已配置的 MCP 服务。现有应用不使用该接口时无需改动。

### 适配器职责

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

### 适配器的超时、取消和清理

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
