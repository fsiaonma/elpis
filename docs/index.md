# Elpis 3.1

Elpis 是面向 AI 编程助手的全栈框架，用 Vue 和 NestJS 构建传统系统与 AI 应用。把业务规则、实现和测试关联起来，编程助手就能在改动前查清影响，改动后验证结果。

[快速开始](#guide/quick-start.md) · [用 Codex 做项目](#guide/collaboration.md) · [配置 Skill 与交接](#guide/assistant.md) · [框架架构与运行流程](#index.md#fig-architecture) · [GitHub](https://github.com/fsiaonma/elpis)

[3.1.0](#guide/codex-3.1.md) · 试用 Web 和离线 Agent 模板，了解四个 Codex Skill，用 `elpis delivery` 查看影响，按计划验证改动。参阅[升级与回退](#guide/upgrade-3.0.md)。

## 从哪里开始

想让 Codex 直接动手？在空目录试试“请使用 Elpis（@fsiaonma/elpis）帮我开发一个员工管理系统”。[从创建到监控、权限检查和质量回归](#guide/collaboration.md)。

| 你的目标 | 第一步 |
| --- | --- |
| 维护已有项目 | 用 [Capability](#guide/capability.md) 描述一项业务，查它的规则和调用方。需要共享执行逻辑时再接入 [Core](#guide/core.md)。 |
| 新建全栈应用 | 按[快速开始](#guide/quick-start.md)从空目录安装 `@fsiaonma/elpis`，用浏览器提交名字，核对接口和页面都显示 `Hello, Mina`。 |
| 给应用增加 Agent | 先看[应用内 Agent](#ai/overview.md)，确认可调用的 Skill、调用者的权限和允许返回的内容。 |

## 用 AI 维护一项业务

根据手头的问题选择工具。应用内 Agent 按需启用，传统系统也能让编程助手查找依据。

- [Context](#guide/context.md) · 这条业务规则写在哪里？
- [RepoMap](#guide/repomap.md) · 哪些调用方可能受影响？
- [Sandbox](#ai/sandbox.md) · 怎样隔离执行已登记的任务？
- [Observe](#guide/observe.md) · 这次请求实际执行了什么？
- [Eval](#guide/eval.md) · 执行结果和回答符合预期吗？

## 验证第一个页面

在空目录运行 `npm init -y` 和 `npm install --save-exact @fsiaonma/elpis@3.1.0`，再按[快速开始](#guide/quick-start.md)安装开发工具并补齐页面和接口。在两个终端分别执行 `npm run build:dev` 和 `npm run dev`。打开 `http://127.0.0.1:8080/`，确认页面显示 `Hello, Elpis`，再改名核对响应。

## 构建应用

[项目结构](#guide/structure.md) · [服务端接口](#server/controller.md) · [前端页面](#frontend/entry.md) · [无密钥实践](#guide/ai-maintenance.md)

[3.0 新能力](#guide/whats-new.md) · [从 2.2 升级](#guide/upgrade-3.0.md) · [更新日志](#changelog.md)
