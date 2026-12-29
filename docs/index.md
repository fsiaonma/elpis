# Elpis 3.0

面向 AI 编程助手的全栈框架，用于开发和维护传统系统与 AI 应用。2.2 已支持运行 Agent、跟踪步骤和基础断言。3.0 让编程助手查到业务依据、扫描调用方，并验证实际执行、取数和回答。

[3.0 新能力](#guide/whats-new.md) · [运行库存示例](#guide/ai-maintenance.md) · [从 2.2 升级](#guide/upgrade-3.0.md) · [更新日志](#changelog.md)

## 用 AI 维护一项业务

| 你要弄清的问题 | 使用指南 |
| --- | --- |
| 库存为什么不能返回成本？ | [Context · 规则和依据](#guide/context.md) |
| 新报表是否也调用这个接口？ | [RepoMap · 调用影响](#guide/repomap.md) |
| 普通服务和 Agent 如何使用同一份权限规则？ | [Core · 共享授权](#guide/core.md) |
| 怎么执行登记过的受限任务？ | [Sandbox · 受控执行](#ai/sandbox.md) |
| 助手说完成，究竟执行了哪一步？ | [Observe · 运行核查](#guide/observe.md) |
| 工具成功但回答错误，怎样测出来？ | [Eval · 业务回归](#guide/eval.md) |

## 构建应用

[创建全栈应用](#guide/quick-start.md) · [仓库结构](#guide/structure.md) · [Controller 与 Service](#server/controller.md) · [前端页面](#frontend/schema-view.md) · [应用内 Agent](#ai/overview.md) · [工程基准与适用范围](#guide/benchmark-3.0.md)
