# Elpis 开发约定

Elpis（`@fsiaonma/elpis`）是面向 AI 应用的全栈工程框架。保持 Vite、NestJS、TypeScript 和 LangGraph 的现有分层，业务逻辑、页面、数据和模型选型留在应用侧。

## 架构边界

- 同一主仓库维护十项能力。内核运行职责包括 Agent Runtime、Agent Loop、Tooling（Skill / Tool）、Guardrails 和 Trace 基础记录。MCP、Multi-Agent、Memory、RAG 和 Eval 基础断言按模块组织。独立开关和实现替换是演进目标，先核实模块装配、运行时调用、存储初始化和已有扩展点。
- 3.0 以 Elpis 一个项目交付。RepoMap、Context、Observe、Eval、Sandbox 的核心工作流须在主仓库和独立安装中可用，不加载其他 Elpis 项目的源码、构建产物或服务。独立 Harness 项目已停止维护，旧平台和 2.2 联动演示只作历史参考。框架发布只在主仓库和空应用核验，不要求同级项目换锁、部署或兼容矩阵。Demo 的业务上线另行决定。按 [V3-23 规格](sdd/part5-ai-engineering/release/spec.md#v3-23--单项目正式版本验收) 复核正式归档、运行与回退。框架的 RAG 检索模块与知识库应用 `elpis-rag` 各自演进。
- Feedback 优先沿用 `runId` 关联反馈，供 Observe 和 Eval 消费。Sandbox 在服务端用 `createSandbox` 登记受控任务，按调用者授权取数。内置执行仅在显式调用时使用本机 Docker，禁止宿主回退。保留 `runInSandbox` 适配器。实机验收与普通测试分开，见 [V3-06 复验](sdd/part5-ai-engineering/release/v3-06.md)。没有明确需求时不新增独立 SDK、管理平台或重型默认依赖。
- 内置 AI 运行时默认开启。传统应用可用 `serverStart({ aiRuntime: false })` 或 Job 的 `bootstrap.aiRuntime: false`。保持上下文独立，关闭后不扫描 Agent、Skill 或初始化闲置存储。修改公开入口时用独立进程核对加载范围。
- 保持包入口、公开类型、已有配置、HTTP 与 SSE 格式、旧 Trace 读写兼容。复用既有编排器、注册表和 Store 接口，保留应用扩展点及鉴权流程。

## 开发流程

1. 遵循 [SDD](sdd/README.md) 的 spec → plan → tasks → implement。处理 Harness 任务先读 [spec](sdd/part4-harness/spec.md)、[plan](sdd/part4-harness/plan.md)、[tasks](sdd/part4-harness/tasks.md) 和相关源码。以仓库内任务板的最新状态为准，一次只执行用户指定的编号。
2. 先看分支、HEAD 和工作区差异，保留用户改动。先补回归测试，确认问题后再改实现。若已有能力满足需求，补足验证即可。未经明确要求不发布 npm 包、不推送远端、不改动其他仓库。
3. 测试读取 `dist/`。用 npm 和仓库锁文件准备依赖，先 `npm run build`，再跑相关用例和 `npm test`。改动 TypeScript 后重新构建。V3-05A 起控制器测试自建临时应用。复验旧提交时仍须使用隔离副本，避免旧测试操作同级 `elpis-demo/dist/modules`。
4. 收尾更新对应任务，记录修改、验证命令、通过、失败与跳过原因、遗留风险。区分基线问题和新增回归，未验证项明确标注。

## 接手业务能力

在已按锁文件安装并运行 `npm run build` 的仓库根目录，从 `node dist/cli.js --help` 开始。先用 `capability list` 按用途找 ID，再用 `capability show <id>` 阅读规则、实现、历史证据与测试引用，用 `capability verify <id>` 检查当前文件。离线状态不能证明实际注册、授权或业务通过。先审查引用和本地 npm 脚本，确认有权在当前环境运行后再单独验证。见 [V3-03 复验](sdd/part5-ai-engineering/release/v3-03.md)。

跨模块维护用 `node dist/cli.js capability impact "调整项目摘要的首页字段" --strict` 重扫目标能力的声明范围。先看 `coverage` 的重扫状态、来源及缺口，再看 `impact.state`。仅在 `matched` 时使用已覆盖的位置。去掉 `--strict` 只核对已记录文件，无法发现新增调用方。全量复核用 `node dist/cli.js capability snapshot --check`。按[单项目取证指南](sdd/part5-ai-engineering/release/v3-05a.md)复核候选，确认后再更新。仍需核实当前装配，改动后独立运行用例。

核对当前应用时，把完整能力声明和独立的预期部署版本传给 `queryCapability(id, definitions, ctx, { expectedRevision })`。逐项检查 Agent 引用和 `verification`。同名注册仍按原顺序覆盖，冲突先复核来源。`registered` 只说明名称存在，`matched` 仅说明当前绑定元数据一致。见 [V3-11 复验](sdd/part5-ai-engineering/release/v3-11.md)。

内置 AI HTTP 使用应用提供的 `ai.access` 解析受信身份、授权动作和投影回答。签名不能代替用户身份。不要从模型参数推断权限。浏览器收到的步骤和 Trace 为摘要，服务端完整记录另行授权。写入完成以 `TraceService.flush(runId)` 的最终状态为准，见 [V3-12 复验](sdd/part5-ai-engineering/release/v3-12.md)。

排查业务错误时，从有权读取的 Trace 调用 `observeCapabilityRun`，依据实际运行、部署版本和步骤定位。用独立审核的预期分别检查执行、返回数据和回答。审核缺失或版本不可比时保留疑问，不自动批准候选。需要验证对象和权限时，按[业务验收指南](docs/guide/ai-maintenance.md)使用 `rule.business` 和受信 `executions`。不要从模型参数、待测输出或预期反推取数记录。运行 `npm run verify:project.query` 可复现多返回字段的反例，见 [V3-05 复验](sdd/part5-ai-engineering/release/v3-05.md)。
