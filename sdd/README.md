# Elpis 开发记录

**[Part 9 · 面向 Coding Agent 的应用开发体验](part9-coding-agent/tasks.md) 19 项任务全部通过。** [CA-19](part9-coding-agent/tasks.md#ca-19--sdd-融入应用开发与交接) 将需求、规格、方案、任务和验证记录接入应用模板与四个项目 Skill。 [CA-08](part9-coding-agent/ca08.md) 按修复后的应用复验计。 3.1.0 预览新增[监控、权限和回归 Skill](part9-coding-agent/skills.md)，与开发 Skill 一起按项目安装。开发前先读 [AGENTS.md](../AGENTS.md) 和当前阶段的规格、计划及验收板。

[Part 8 · 应用生态升级与 Harness 实践](part8-apps/tasks.md) 已完成 20/20，见[线上验收](part8-apps/live.md)。[Part 7 已完成](part7-website/web-11.md)。[Part 6](part6-dx/tasks.md) 暂停在 26/28。

Elpis 3.0.0 研发周期已于 2026-12-29 [正式结束](part5-elpis-3/README.md#线上验收与结项)。框架以单个 [npm 包](part5-elpis-3/v3-23-npm.md)交付。查发布证据或复跑某项验收，请用 [3.0 阶段索引](part5-elpis-3/README.md)。

| 阶段 | 需求 | 方案 | 任务与验收 | 相关记录 |
| --- | --- | --- | --- | --- |
| 9 · Coding Agent 应用开发体验 | [规格](part9-coding-agent/spec.md) | [方案](part9-coding-agent/plan.md) | [任务板](part9-coding-agent/tasks.md) | [18 次独立对照](part9-coding-agent/trials.md) · [工程复验与版本建议](part9-coding-agent/results.md) · [基线](part9-coding-agent/baseline.md) |
| 8 · 应用生态 | [规格](part8-apps/spec.md) | [方案](part8-apps/plan.md) | [任务板](part8-apps/tasks.md) | [框架升级指南](../docs/guide/upgrade-3.0.md) |
| 7 · 官网 | [规格](part7-website/spec.md) | [方案](part7-website/plan.md) | [任务板](part7-website/tasks.md) | [页面分工](part7-website/README.md) |
| 6 · 开发者体验与开源质量 | [规格](part6-dx/spec.md) | [方案](part6-dx/plan.md) | [任务板](part6-dx/tasks.md) | [阶段索引](part6-dx/README.md) · [架构复核](part6-dx/dx-01.md) · [复验](part6-dx/dx-01-checks.md) |
| 5 · Elpis 3.0 | [规格](part5-elpis-3/spec.md) | [方案](part5-elpis-3/plan.md) | [任务板](part5-elpis-3/tasks.md) | [产品决策](part5-elpis-3/product.md) · [后续会话](part5-elpis-3/start.md) |
| 4 · Harness 2.2 | [规格](part4-harness/spec.md) | [方案](part4-harness/plan.md) | [任务板](part4-harness/tasks.md) | [多项目兼容](part4-harness/compat.md) · [历史联动](part4-harness/integration/README.md) |
| 3 · Agent | [规格](part3-agent/spec.md) | [方案](part3-agent/plan.md) | [任务板](part3-agent/tasks.md) | |
| 2 · Nest | [规格](part2-nest/spec.md) | [方案](part2-nest/plan.md) | [任务板](part2-nest/tasks.md) | |
| 1 · Vite | [规格](part1-vite/spec.md) | [方案](part1-vite/plan.md) | [任务板](part1-vite/tasks.md) | [Demo 接入约束原文](part1-vite/demo-constraints.md) |

## spec → plan → tasks → implement

每个阶段只设一个顶层目录。新增专项放入所属阶段，保留既有任务、决策与验收记录。

1. 用 `spec.md` 定义目标、稳定接口、禁止项和验收标准。
2. 用 `plan.md` 说明实施路径、改动边界和对照方法。
3. 用 `tasks.md` 拆分任务并跟踪状态，一次只推进指定任务。
4. 实施时引用这三份文档和当前任务，先补验证再改代码。施工单沿用原规格，收尾时写明结果、失败、跳过与风险。

框架源码、示例、脚本和生成物的位置见[项目结构](../docs/guide/structure.md)。应用升级请直接查看[版本差异](../CHANGELOG.md)和[升级指南](../docs/guide/upgrade-3.0.md)。
