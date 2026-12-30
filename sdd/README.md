# Elpis 开发记录

**当前阶段为 Part 6 · Coding Agent 持续交付与产品验证。** 先读 [AGENTS.md](../AGENTS.md)，再看[规格](part6-delivery/spec.md)、[实施方案](part6-delivery/plan.md)和[任务板](part6-delivery/tasks.md)。目前仅规划，建议从 VD-01 冻结独立验收判据开始。

| 阶段 | 需求 | 方案 | 任务与验收 | 相关记录 |
| --- | --- | --- | --- | --- |
| 6 · 持续交付与产品验证 | [规格](part6-delivery/spec.md) | [方案](part6-delivery/plan.md) | [任务板](part6-delivery/tasks.md) | 独立交付、外部采用、模型增益 |
| 5 · AI 应用工程化 | [规格](part5-ai-engineering/spec.md) | [方案](part5-ai-engineering/plan.md) | [任务板](part5-ai-engineering/tasks.md) | [专项索引](part5-ai-engineering/README.md) · [3.0.0 正式交付](part5-ai-engineering/release/README.md) · [3.1.0 预览](part5-ai-engineering/coding-agent/results.md) |
| 4 · Harness 2.2 | [规格](part4-harness/spec.md) | [方案](part4-harness/plan.md) | [任务板](part4-harness/tasks.md) | [多项目兼容](part4-harness/compat.md) · [历史联动](part4-harness/integration/README.md) |
| 3 · Agent | [规格](part3-agent/spec.md) | [方案](part3-agent/plan.md) | [任务板](part3-agent/tasks.md) | |
| 2 · Nest | [规格](part2-nest/spec.md) | [方案](part2-nest/plan.md) | [任务板](part2-nest/tasks.md) | |
| 1 · Vite | [规格](part1-vite/spec.md) | [方案](part1-vite/plan.md) | [任务板](part1-vite/tasks.md) | [Demo 接入约束原文](part1-vite/demo-constraints.md) |

原 Part 5～9 合并为 Part 5，历史任务号 V3、DX、WEB、APP、CA 均可从[专项索引](part5-ai-engineering/README.md)查到。新任务使用 Part 6 的 VD 编号。3.0.0 已正式发布，3.1.0 按预览记录。

## spec → plan → tasks → implement

每个阶段只设一个顶层目录。新增专项放入所属阶段，保留既有任务、决策与验收记录。

1. 用 `spec.md` 定义目标、稳定接口、禁止项和验收标准。
2. 用 `plan.md` 说明实施路径、改动边界和对照方法。
3. 用 `tasks.md` 拆分任务并跟踪状态，一次只推进指定任务。
4. 实施时引用这三份文档和当前任务，先补验证再改代码。施工单沿用原规格，收尾时写明结果、失败、跳过与风险。

框架源码、示例、脚本和生成物的位置见[项目结构](../docs/guide/structure.md)。应用升级请直接查看[版本差异](../CHANGELOG.md)和[升级指南](../docs/guide/upgrade-3.0.md)。
