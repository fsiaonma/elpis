# Elpis 3.0 新能力

Elpis 2.2 已经能运行 Agent、记录步骤并执行基础断言。3.0 增加了围绕一项业务的开发与维护工具。你可以让编程助手先查依据、分析调用方，再根据实际执行结果检查改动。

[如何与 AI 协作](#guide/collaboration.md) · [了解业务能力](#guide/capability.md) · [升级与回退](#guide/upgrade-3.0.md)

## 从 2.2 到 3.0

| 要解决的问题 | 2.2 已有基础 | 3.0 可以怎么做 |
| --- | --- | --- |
| 普通服务和 Agent 如何复用规则？ | 应用组织 Service 和 Skill | 通过 [Core](#guide/core.md) 将输入解析、授权、执行和返回字段筛选绑定到一项业务。 |
| 规则在哪里？ | Nest 模块、Skill 和业务代码 | 用 [Context](#guide/context.md) 从业务 ID 找到约定、决策和测试。 |
| 有没有遗漏调用方？ | 查项目代码和测试 | 用 [RepoMap](#guide/repomap.md) 重扫声明范围，查找新增引用和无法静态判断的位置。 |
| 怎样执行受限任务？ | `runInSandbox` 对接应用适配器 | 用 [Sandbox](#ai/sandbox.md) 注册任务，授权后显式调用本机 Docker。原适配器仍可用。 |
| 实际执行了什么？ | Trace 记录步骤、时间和调用结果 | 用 [Observe](#guide/observe.md) 按业务 ID 核对实现、部署版本与运行结果。 |
| 调用成功，回答却不正确怎么办？ | 基础断言检查调用、成功和文本片段 | 用 [Eval](#guide/eval.md) 对照独立预期，分别核对访问对象、数据和回答。 |

## 两次实验，看出区别

[无密钥实践](#guide/ai-maintenance.md#从库存例子开始)使用固定模型，演示怎样[发现新增调用方](#guide/ai-maintenance.md#变更前查影响)和[识别错误回答](#guide/ai-maintenance.md#stock-question)。练习比较的是同一框架下的应用实现，不能推断模型能力提升。

## 根据项目选择接入范围

- **已有项目**。先用本地 CLI 和 `elpis.capabilities.json` 描述一项业务。只在开发机或 CI 查引用时可使用开发依赖。
- **新建应用**。从[第一个页面](#guide/quick-start.md)开始。仅需 Web 或 Job 时，选择 `aiRuntime: false` 可跳过 Agent 扫描和闲置存储初始化。
- **应用内 Agent**。核对 [HTTP 授权](#ai/api.md)、Skill 实际绑定和 Trace 所有权。业务身份、数据和合格答案由应用决定。

[查看完整更新日志](#changelog.md)
