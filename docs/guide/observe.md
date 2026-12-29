# Observe · 从业务 ID 追到一次真实执行

助手说“已完成”，用户却没看到库存。先区分三个问题。当前部署装配了哪个 Skill？这次运行执行成功了吗？数据源实际读了什么？

[运行库存示例](#guide/ai-maintenance.md)中的 `node agent.js` 会自动完成这些检查。下面的服务端片段对应[示例的 verify 和 savedTrace 函数](https://github.com/fsiaonma/elpis/blob/main/examples/stock/agent.js)，需要已授权的 Job 或 Nest 上下文。

## 用户报告异常时，先还原发生了什么

Observe 按运行标识定位实际分派。静态引用不能说明当时跑的版本。如果只有浏览器摘要，先向有权限的服务端操作者索取脱敏结论。不要把完整 Trace 发给编程助手。

## 交给编程助手

```text
仅在授权范围内按 runId 复核一次库存查询。分开报告持久化、执行版本、实际读取次数和字段范围。列出缺失证据，不输出身份或原始记录，不重放生产请求。
```

在库存副本执行 `node agent.js`，看到 `trace saved` 后核对 `failed -> succeeded`。两个步骤结果不同，回答却相同，留给 [Eval](#guide/eval.md) 判断。

[查字段与排错](#guide/maintenance-reference.md#observe)

## 第一步 · 检查当前部署

```js
const { queryCapability } = require('@fsiaonma/elpis');
const { bindings } = queryCapability(
  'stock.read', [stock.definition], ctx, { expectedRevision: revision }
);
for (const binding of bindings) {
  console.log(binding.skill, binding.registration, binding.verification.state);
}
```

`revision` 应来自独立的部署记录。不要拿 Skill 自报的版本当作预期。`registered` 只说明名称存在，`matched` 进一步核对能力 ID、实现引用和版本。继续查看 `agents` 是否包含预期的 `clerk`。绑定正确也可能在运行中因权限不足而失败。

## 第二步 · 确认保存，再读取记录

```js
const { TraceService, observeCapabilityRun } = require('@fsiaonma/elpis');

async function inspectStock(ctx, runId) {
  const traces = ctx.get(TraceService);
  const receipt = await traces.flush(runId);
  if (receipt.persistence !== 'saved') return { receipt };
  const trace = await traces.load(runId);
  if (!trace || trace.runId !== runId) return { receipt };
  return { receipt, ...observeCapabilityRun(trace, 'stock.read') };
}
```

在发起运行的同一上下文中确认写入。`flush` 给出执行和持久化两种状态。客户端收到 SSE 的 `done` 不能替代保存回执。完整 Trace 仅供已授权的服务端读取，浏览器使用[公开摘要](#ai/trace-eval.md)。

| 看到什么 | 可以确认什么 | 还要查什么 |
| --- | --- | --- |
| `attempts` 为空 | 未找到带该能力标记的有效调用 | 旧 Trace 可能缺少标记。检查部署、分派和委派路径。 |
| `status: failed` | 这次 Skill 调用失败 | 核对服务端拒绝原因与访问记录。不能仅凭失败推断零读取。 |
| `status: succeeded` | 该次调用返回成功 | 对照实际对象、身份范围、允许字段和最终回答。 |

## 第三步 · 关联实际取数

`observeCapabilityRun` 也会沿委派步骤查找子运行。用每次尝试的 `runId`、`path`、`skill` 和 `revision` 定位执行，再到受信的数据访问层查证。不要用模型参数或预期值补写记录。

库存示例在 `execute` 中计数。拒绝时读数没有增加，授权时增加 1。第一版的两次回答都是“已完成”，执行状态却从 `failed` 变成 `succeeded`。下一步用 [Eval](#guide/eval.md) 判断第二次回答是否合格。
