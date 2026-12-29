# 用两种入口查同一份库存

这是一个可复制的业务示例。将已安装的 `@fsiaonma/elpis` 中的 `examples/stock` 复制到空应用根目录，在副本里运行。请勿覆盖已有应用的声明。

```sh
node check.js
node agent.js
```

第一条命令走普通服务，预期 `stock.read OK`。第二条在两个临时应用用 Job 启动真实的 Agent 调度，无需模型密钥、数据库或 Docker。固定模型在工具参数里声称有权限。每个版本都先验证服务端拒绝后零读取，再以有权身份重试。

- `stock.read binding matched` 表示已核对 Job 所在应用的 Agent 引用、Skill 注册、能力 ID、实现引用和预期部署版本。两个版本都做相同检查，授权和实际执行另验。
- `stock.read trace saved` 表示在 Job 中用 `TraceService.flush(runId)` 确认运行结束且存储完成，并从存储读回同一运行和输出。
- `stock.read failed -> succeeded` 记录第一版的两次执行。两次回答都说“已完成”。
- `stock.read answer-mismatch -> passed (fixed)` 比较两个版本中有权读取的运行。第二版依据真实工具结果回答“A1 库存 7”。实际对象和身份范围、完整字段、回答均符合独立预期。

示例通过 `ctx.runId` 关联业务访问记录和文件 Trace。记录保存在演示进程内。审核身份和决定为模拟值，真实应用要从独立审核流程读取原始决定。应从真实数据源记录实际查询对象，不要照抄模型请求或预期值。严格验收见[接手指南](../../docs/guide/ai-maintenance.md)。

## 规则

只有服务端确认有北仓读取权限的调用者才能查库存。读取 A1 时只返回商品编号和可用数量 7，成本只留在服务端。拒绝时读取次数为零。输入不合法、未授权和商品缺失有独立错误码。

## Decision

本例选择在 [stock.js](src/stock.js) 内集中授权和投影，防止普通业务与 [Skill](src/stock.skill.js) 维护两份规则。模型参数不能证明身份。上线前须替换合成数据、调用者来源、版本标记和固定模型。读取计数仅用于本地单进程演示。

[独立业务检查](check.js) 和 [Agent 检查](agent.js) 可分别复跑。声明中的分析目录只覆盖 `src`，从根目录发起的普通调用仍需单独复核。
