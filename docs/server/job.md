# 一次性任务 Job

适用于定时生成日报、CI 中评测 Agent、手动重建索引等任务。外部调度器或终端启动一次脚本，Elpis 创建独立的 Nest 应用上下文，执行一个任务，然后关闭上下文。无需启动 Web 服务、准备前端资源或占用端口。

## 从一个可运行的任务开始

在业务项目中创建 `app/jobs/check.job.ts`。这个例子只读取项目配置，无需模型或数据库。

```ts
import type { JobDefinition } from '@fsiaonma/elpis';
import { ConfigService } from '@fsiaonma/elpis/nest';

const check: JobDefinition<{ date: string }> = {
  name: 'check',
  run({ get, input, signal }) {
    signal.throwIfAborted();
    if (!input?.date) throw new Error('请提供日期');
    return { app: get(ConfigService).get('name'), date: input.date };
  },
};

export default check;
```

在业务仓库根目录添加 `job.cjs`。由入口决定如何处理失败、保存结果和设置退出码。

```js
const { jobStart } = require('@fsiaonma/elpis');

jobStart('check', {
  input: { date: process.argv[2] },
  bootstrap: { name: 'MyApp' },
  timeoutMs: 60000,
}).then(result => {
  console.log(result);
}).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
```

按[快速开始](#guide/quick-start.md)配置 TypeScript，确保编译范围包含 `app/jobs/**/*.ts`。在仓库根目录执行：

```bash
npm run build:modules
node job.cjs 2026-12-15
```

Elpis 按当前工作目录扫描 `dist/jobs/**/*.job.js`，按导出的 `name` 匹配。支持默认导出和 CommonJS 的 `module.exports`。名称必须非空、无空白且全局唯一。任务文件只声明定义，避免在导入时执行工作。未知名称、无效定义、重名或业务模块导入失败都会阻止执行。

## 调用约定

`jobStart<TResult>(name, options?)` 返回 `Promise<TResult>`。每次调用创建一个独立上下文，读取与 Web 应用相同的[分层配置](#guide/config.md)，加载业务模块，默认启用 Agent、Skill 和工具，跳过内置的页面与项目模块。Job 无需经过 HTTP 接口，调用方负责参数校验、权限、调度、重试和幂等。

| 参数 | 说明 |
| --- | --- |
| `input` | 原样传给任务，省略时为 `undefined`。泛型用于类型提示，业务代码仍需校验。 |
| `bootstrap` | 启动配置，如 `{ name: 'MyApp' }`。与本次任务的输入分开。 |
| `timeoutMs` | 可选正整数，最大 2147483647。仅覆盖 `run`，初始化和关闭耗时另计。超时抛出 `TimeoutError`。 |
| `signal` | 外部 `AbortSignal`。提前取消会跳过初始化，启动过程中取消会在上下文就绪后跳过执行。 |

`JobDefinition<TInput, TResult>` 要求 `name` 和 `run(ctx)`。其中 `JobContext<TInput>` 提供名称、输入、合并后的取消信号和 `get(Provider)`。通过类、字符串或符号查找已注册的单例服务，查找范围覆盖整个应用。无需为 Job 再注册一遍业务服务。

## 只运行传统业务

在 Elpis 3.0 中，可将上方 `check` 示例的 `bootstrap` 改成 `{ name: 'MyApp', aiRuntime: false }`。框架仍扫描业务模块和 Job，保留依赖注入、超时、取消和关闭钩子。任务可以继续使用 `@fsiaonma/elpis/core` 的授权和结果投影。无需创建 AI 存储目录。

把选项放在 `bootstrap` 下，放在 `input` 或 Job 选项顶层不会生效。需要使用内置编排器的任务保留默认配置。多个任务可以在同一进程中分别选择，已经载入的模块仍留在 Node 缓存里。

## 在任务中调用 Agent

将业务服务或 `LangGraphOrchestratorService` 作为参数传给 `get`。针对已有的 [Agent](#ai/agent.md)，可在 `run` 内执行：

```ts
import { LangGraphOrchestratorService } from '@fsiaonma/elpis/nest';

// run(ctx) 内
const agent = ctx.get(LangGraphOrchestratorService);
const result = await agent.run('assistant', ctx.input, { signal: ctx.signal });
return result.output;
```

## 结束与取消

- 成功时返回处理函数的原始结果。执行失败时错误传回调用方。框架记录名称、状态和耗时，入口自己决定进程退出码。
- 成功创建的上下文会在执行完毕、失败或取消后关闭。自建的定时器、连接和子进程应在 `finally` 或 Nest 销毁钩子中释放。
- 取消信号会结束等待并触发清理。JavaScript 无法强行停止任意函数，请把 `ctx.signal` 传给网络请求和 Agent，并在写入数据前检查 `ctx.signal.throwIfAborted()`。对阻塞操作、初始化或退出时限有要求时，还应在调度器设置进程级超时。
