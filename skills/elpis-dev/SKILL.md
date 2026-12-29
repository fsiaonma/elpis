---
name: elpis-dev
description: 使用 Elpis（@fsiaonma/elpis）创建或维护 Vue、NestJS 全栈应用和业务 Agent。适用于“请使用 Elpis 帮我开发…”、接手 Elpis 项目或实现业务变更。Use for building and extending Elpis apps. 单独查运行、审权限、做回归分别优先使用 elpis-observe、elpis-security、elpis-eval。
---

# Elpis 应用开发

先查应用的 AGENTS.md、依赖和锁文件。Elpis 源仓库是 https://github.com/fsiaonma/elpis 。按已安装版本读取 node_modules/@fsiaonma/elpis/DEVELOPMENT.md。正式 3.0.0 若无此文件，用 https://fsiaonma.github.io/elpis/#guide/quick-start.md 与随包 docs/guide/ai-maintenance.md。缺少网络时说明缺失资料，不臆造 CLI。

## 新建

- 保持用户的业务需求。确定可写目录、安装权限、业务验收条件和受信身份。优先复用已安装包里的起步模板，先预览再写新目录。已有项目保留结构和原指令。禁止向应用复制框架仓库的 AGENTS.md。
- 传统 Web 用 serverStart 的 aiRuntime: false。实现 app/pages 的 entry 文件、Vue 页面及 app/modules 的 Nest API，分别构建前后端。保留签名，用浏览器核对一次真实读写、刷新与拒绝。
- 应用 Agent 在 app/agents 与 app/skills 维护源码。Skill 和 Controller 共用 Service 或 Core 的解析、授权、执行与投影。身份取自服务端。内置 AI HTTP 使用 ai.access。用 examples/stock 核对无权零读取与有权结果，再接实际模型。
- 简历等敏感业务先确认留存许可。在支持摘要的候选包中使用 ai.store.trace.mode = 'summary'，配置受保护的独立路径，用静态非敏感名称登记 Skill 和能力版本。先用虚构数据跑一次，flush 后按 runId 回读并确认 summary.execution 和实际分派。空实现、旧版不支持或读空时停止验收。分开检查 Memory、业务日志和原文清理策略。
- 写入应用自己的运行、测试和交接方式。把真实业务的规则、实现、权限、独立验收入口关联到 elpis.capabilities.json。没有历史证据就保留缺口。

## 接手和排错

在应用目录从本地 node_modules/.bin/elpis --help 开始。按 capability list、show、verify 和 impact <id> --strict 查依据。先检查 coverage，再看 impact.state。旧快照只生成候选，审核后才替换。离线 verify 不执行业务测试。

按授权从 runId 找 Trace，核实实际注册、部署版本、读取对象和允许字段，最后核对回答。证据不足时指出未知项。先补能重现错误的测试，再验证修复和原有拒绝路径。交付启动、停止、回退方法和仍未验证的行为。
