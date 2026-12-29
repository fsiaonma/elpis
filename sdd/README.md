# SDD · spec → plan → tasks → implement

每个 Part 开头把三件套放进本目录。目录名叫 **sdd**，不要叫 specs：`spec.md` 只是三份里的需求分析。**写代码只发生在 implement。** 施工单开头钉三件套和当前任务，正文不另写一份规格。

    spec   做成什么样 · 稳定面 / 禁止 / 验收
    plan   准备怎么做 · 改哪 / 不改哪 / 对照
    tasks  按什么顺序 · 一节课一条
    implement  钉三件套 + 当前任务 · 施工单正文不改 · 才改代码

| Part | 目录 |
|------|------|
| Vite | part1-vite/ |
| Nest | part2-nest/ |
| Agent | part3-agent/ |
| Harness | part4-harness/ |
| Elpis 3.0 | [part5-elpis-3/](part5-elpis-3/start.md) |

Elpis 3.0 按[单项目交付决策](part5-elpis-3/product.md)验收。原[多项目升级验证](part4-harness/compat.md)保留为历史工具，不作为框架发布前置步骤。独立 Harness 项目已停止维护。

## 第四阶段 · Harness 联动历史记录

[新窗口启动词](part4-harness-integration/start.md) · [五项目联动规格](part4-harness-integration/spec.md) · [技术方案](part4-harness-integration/plan.md) · [执行任务板](part4-harness-integration/tasks.md) · [原验收记录](part4-harness-integration/acceptance.md)

上述五项目联动专项与框架 T01–T07 分开记录。仅用于查阅历史，不再执行该专项的多仓流程。

真源在本仓库。vibe 和 spec 打架，听这些 Markdown。

## Part 5 · Elpis 3.0

[产品决策](part5-elpis-3/product.md) · [规格](part5-elpis-3/spec.md) · [方案](part5-elpis-3/plan.md) · [任务板](part5-elpis-3/tasks.md) · [V3-01 复验](part5-elpis-3/v3-01.md) · [V3-02 复验](part5-elpis-3/v3-02.md) · [V3-03 复验](part5-elpis-3/v3-03.md) · [V3-04 复验](part5-elpis-3/v3-04.md) · [V3-05 复验](part5-elpis-3/v3-05.md) · [V3-05A 单项目取证](part5-elpis-3/v3-05a.md) · [V3-06 内置 Sandbox](part5-elpis-3/v3-06.md) · [V3-06A 能力模块](part5-elpis-3/v3-06a.md) · [V3-07 真实项目复验](part5-elpis-3/v3-07.md) · [独立选型记录](part5-elpis-3/v3-07-study.md) · [V3-08 本地候选版](part5-elpis-3/v3-08.md) · [V3-09 依赖与 Docker 复验](part5-elpis-3/v3-09.md) · [V3-10 业务验收](part5-elpis-3/v3-10.md) · [V3-11 注册和绑定](part5-elpis-3/v3-11.md) · [V3-12 运行权限与 Trace](part5-elpis-3/v3-12.md) · [V3-13 按需装配](part5-elpis-3/v3-13.md) · [V3-14 影响证据与声明成本](part5-elpis-3/v3-14.md) · [V3-15 独立模型对照](part5-elpis-3/v3-15.md) · [V3-16 架构审查与 RC2](part5-elpis-3/v3-16.md) · [V3-17 数据库安全与迁移](part5-elpis-3/v3-17.md) · [V3-18 AI 依赖安全](part5-elpis-3/v3-18.md) · [V3-19 HTTP 与持久化](part5-elpis-3/v3-19.md) · [V3-20 迁移、恢复与发布复核](part5-elpis-3/v3-20.md) · [V3-21 双应用本机预发布](part5-elpis-3/v3-21.md) · [V3-22 权限、依赖与专用 Linux](part5-elpis-3/v3-22.md) · [V3-23 单项目正式版本验收](part5-elpis-3/v3-23.md) · [3.0.0 发布前最后复核](part5-elpis-3/v3-23-final.md) · [本地合并与正式标签](part5-elpis-3/v3-23-merge.md) · [3.0.0 远端交付](part5-elpis-3/v3-23-remote.md) · [3.0.0 正式发布](part5-elpis-3/v3-23-npm.md) · [后续会话](part5-elpis-3/start.md)
