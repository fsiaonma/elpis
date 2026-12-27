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

## Elpis Harness 通用化专项 · 第四阶段

[新窗口启动词](part4-harness-integration/start.md) · [五项目联动规格](part4-harness-integration/spec.md) · [技术方案](part4-harness-integration/plan.md) · [执行任务板](part4-harness-integration/tasks.md)

本专项目标是让 RepoMap、Context、Sandbox、Observe、Eval 在同一个参考应用中协作。它与框架自身的 `part4-harness/` T01–T07 分开编号，实施状态以专项任务板为准。

多项目升级验证见 [T07 使用说明](part4-harness/compat.md)。在框架根目录执行 `npm run compat` 可只读查看依赖清单。

真源在本仓库。vibe 和 spec 打架，听这些 Markdown。

## Part 5 · Elpis 3.0

[产品决策](part5-elpis-3/product.md) · [规格](part5-elpis-3/spec.md) · [方案](part5-elpis-3/plan.md) · [任务板](part5-elpis-3/tasks.md) · [V3-01 复验](part5-elpis-3/v3-01.md) · [后续会话](part5-elpis-3/start.md)
