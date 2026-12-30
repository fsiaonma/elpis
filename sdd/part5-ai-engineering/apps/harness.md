# 五项 Harness 能力如何迁移到 3.0

独立平台已停止维护。旧 [设计](../../part4-harness/spec.md)、[计划](../../part4-harness/plan.md)、[进度](../../part4-harness/tasks.md) 和 [2.2 演示](../../../docs/harness/index.html#/zh/after/compare) 供查阅。本轮只读取旧仓库的分支、提交和实现，没有运行或升级旧服务。下表给出本地核对版本和 3.0 入口。

| 能力 | 历史项目与实现 | 3.0 在应用内的操作 | 仍由应用负责 |
| --- | --- | --- | --- |
| RepoMap | elpis-repomap 142de03，app/analyzers/deps/js/index.ts 的 jsAdapter | [扫描](../../../app/capability/repomap.ts)声明目录内的直接依赖，严格重扫发现新增调用方 | 复核范围外、包、别名和间接调用，旧多语言图谱不自动导入 |
| Context | elpis-context 69ee03d，app/knowledge/validate-knowledge.ts 的来源和引文核验 | 在声明中引用规则、决策、测试原文，生成[定位快照](../../../app/capability/analysis.ts) | 独立审核原文及变更，未引用资料不在覆盖范围内 |
| Observe | elpis-observe 53907fc，server/src/api.controllers.ts 的项目查询与 Trace 预览 | 等待 TraceService.flush，按授权的 runId 回读，用 [observeCapabilityRun](../../../app/ai/trace/capability.ts) 查实际实现、版本和步骤 | 控制访问、脱敏、存储与留存，旧数据库保留原权限 |
| Eval | elpis-eval a968e5d，app/engine/agent-eval.ts 的批次比较 | 关联反馈，独立复核验收规则，传入真实取数记录，用 [compareCapabilityRuns](../../../app/ai/eval/capability-regression.ts) 比较结果与回答 | 不能用模型参数或预期反推实际取数，缺证据保留不可比较状态 |
| Sandbox | elpis-sandbox ae34c99，app/modules/sandbox/sandbox.controller.ts 的任务输入接口 | 在服务端用 [createSandbox](../../../app/ai/sandbox/registry.ts) 固定任务、镜像、命令和限额，由调用者授权取数 | 内置执行需显式调用本机 Docker，失败不在宿主执行。保留 runInSandbox 适配器。按[实机步骤](../release/v3-06.md)单独验收 |

## 在现有应用验证

1. 先阅读 [业务规则](../../../docs/guide/ai-maintenance.md) 和应用自己的 sdd/elpis-3/business.md。在干净应用目录按锁安装、构建，运行 `npm run verify:impact`，核对调用方及引文的新增和删除。
2. 运行 `npm run verify:business`。例如 Radar 的两个跟踪链接只应产生一条新闻。拒绝时零读取，授权后先给出模糊回答，再按业务投影回答。核对两轮步骤、返回字段、范围、对象和结论。样例使用固定模型与模拟审核，不导入旧平台的审批。
3. 普通业务样例不需要 Sandbox。主仓构建后 `node --test sdd/part5-ai-engineering/apps/harness.test.cjs` 仅验证单包出口及未知任务被拒。涉及不可信输入时单独复核执行环境和清理回执。

切换时冻结旧写入、按项目权限保全历史记录，先在隔离环境验证读取和拒绝，再切换新入口。回退前核对[应用版本和存储差异](rollback.md)，不直接覆盖旧数据库或重放有副作用的任务。
