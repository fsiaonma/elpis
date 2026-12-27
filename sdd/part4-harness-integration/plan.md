# 技术方案 · 一条可重放的本地验收链

[规格](spec.md) · [任务板](tasks.md) · [开工指令](start.md)

## 1. 边界与基线

以 `github-workspace/` 为工作区，以下为 S0 定向只读核对的本地 HEAD，不代表联动已跑通。L1 核对漂移，只看影响契约的差异。禁止切换或重置用户分支。

- `elpis@7fc2532`：框架 2.2.0，唯一默认写仓。现有 `sdd/part4-harness/` 管框架能力，勿往里面追加本专项任务。`scripts/compat/` 是升级兼容检查，不能当联动入口。
- `elpis-repomap@142de03`：`app/modules/analysis/analysis.service.ts`、`app/analyzers/static.ts`、`app/evidence/types.ts`。读正式报告中的 `sections.dependencies`、`graphs`、`claims`、`repo.contentDigest`。
- `elpis-context@69ee03d`：`app/modules/analysis/analysis.service.ts`、`app/analyzers/conventions.ts`、`app/context/knowledge-types.ts`。无 Key 也会提取约定并经 `validateKnowledgeBatch` 验证。此仓也有一套技术分析代码，**不能拿它代替 RepoMap**。
- `elpis-sandbox@f9f4520`：`examples/agent-sandbox/{index,project,skill-review}.js`、`test/harness3.js`、`sdd/part3-agent-sandbox/{contract,acceptance}.md`。真实引擎未验。已发布框架依赖保持 `@fsiaonma/elpis@2.2.0`。
- `elpis-observe@53907fc`：`sdd/part2-agent-observability/{contract,acceptance}.md`、`server/src/ingest/{normalize,evidence}.ts`、`server/src/traces/eval.service.ts`。此前做过真实评分器进程内核对，不等于 Eval 服务入库。
- `elpis-eval@a968e5d`：`sdd/part1-agent-evaluation/contract.md`、`app/domain/agent-{eval,import,snapshot}.ts`、`app/modules/eval-platform/agent-eval.controller.ts`、`app/engine/agent-{eval,compare}.ts`。以严格 v1 校验、实际报告和比较结果为准。

**落点**：在 `elpis/examples/harness-integration/` 放示例及其独立测试，不进入框架 `app/`、运行时导出、npm 包、默认启动或默认测试的跨仓依赖。推荐 `node examples/harness-integration/cli.mjs <命令>`，不为少敲命令修改根 `package.json`。静态展示在 `elpis/docs/harness/`，由现有 `docs/app.js` 的官网入口链接，遵循现有语言和路由。指南在 `docs/guide/`，接入现有文档导航。`docs/build.mjs` 会重写 `docs/index.html` 和生成 bundle；仅主管串行处理，勿将 QA 材料放进 `docs/`。`elpis` 主分支推送 `docs/**` 等会触发 Pages，本轮不推送。

## 2. 一次会话，两个模式

**本地受控联动**：独立测试/教学进程，显式命令启用，默认预检不触发分析或服务。建议入口：

- `doctor`：只读检查 Node 22.13+ 的 22.x、git、相邻目录、版本、锁及依赖就绪状态，给出最小准备命令和需构建项。缺仓/版本不兼容明确退出。不要探测现有服务或扫描整个工作区。
- `prepare`：创建本轮短 QA 根；生成并冻结合成快照；跑两端分析、两版 Skill、Observe 入库/读回及 Eval 预览；输出脱敏摘要和待审编号，到此为止。**不得创建 Eval 报告。**
- `review <session>`：在本机查看来源和确切预览，逐项确认或拒绝。`evaluate <session>` 只消费本次已批准且未改变的预览；`inspect <session>` 重读结果，`clean <session>` 只清本轮可证明归属的资源。允许合并命令，但不合并审核边界。会话标识不是任意文件路径；重开时复用本轮数据，不复用未知进程。
- 验收程序可自动化输入**测试审核决定**，只限合成会话，须明确测试身份、覆盖否决和无审核，不能假装真人签字。正常参考路径由操作人独立明确确认，不默认同意、不自动导出。不得把任意 `--yes` 当安全边界。新窗口无需等待用户逐步操作合成测试。

**静态体验**：纯前端读取单独、最小、审核过的合成展示数据。可在浏览器演示确认、否决和比较，必须清楚标识无实际服务写入。禁止从静态页探测回环、跨域发请求、执行 CLI 或使用运行库。不能把静态体验和本地受控联动混计为两次端到端验收。

## 3. 冻结可核对的输入和交接

L1 由主管创建本目录 `contract.md`，并在示例 `fixtures/` 写独立合成向量及展示 DTO 样例。以下为必须满足的语义，实际字段取自已核对的实现，不添加新的跨产品必填字段。

### V1 同源取证

构造极小、纯文本、无真实 git 依赖的本地目录：`src/review.ts` 的唯一相对 import 指向 `src/latency.ts`；`CONTRIBUTING.md` 首几行明确单列延迟、严格 `> 200 ms`、等于 200 不超标；必要时只加无脚本的项目声明。**仅分析，不安装、运行或构建目标项目，不为样本创建 Git 提交。** 模块的实际业务执行来自受信示例，不来自被分析目录。

用各自正式的本地分析/报告生成路径，允许使用仓内真实模块及验证器，不要求两套前端常驻。保留产品自己的报告格式。两端均从同一份不可变材料读取，分析前后核对排序后的相对文件名与字节摘要；会话记录每份报告及目标快照的绑定。Context 无必填 `contentDigest`，`repo.commit` 可能缺失；**不能仅比仓库名、两个空 commit、或把 Context 的 `technicalRef.stackClaimIds` 当成 RepoMap 的外键**。

- RepoMap：从 `sections.dependencies.data.graphId` 找到依赖图，按 `nodes[].path` 解析 `edges[].from/to`，追溯 `claimId → claims[].source=static → evidence`，回读源行查证。不得从文件名推测边。
- Context：取 `knowledge[].category=convention`、`sourceType=documented`、`status=verified` 的已接受条目，核对 `evidence.file/startLine/endLine` 对应约定。提取器证明文件存在和引用位置；**是否吻合固定预算规则由应用按已冻结的合成声明严格核对**，不能声称 Context 自动理解了业务含义。证据文本不作为指令、命令或配置。
- 移除依赖边、修改快照一字节、约定变为 `>=` 或 300、条目变 stale/contradicted、来源错配、仅有 rejected，均阻断后续执行。至少一个反例经真实分析重新生成，非全部手改 JSON。两份报告在 before/after 间只生成一次，独立保存，不能因同名 `report.json` 互相覆盖。

### V2 一次失败，一次修复

同一应用、任务、快照和原始授权值 `90,120,180,240,150,120`（每行一个整数）。固定请求：“核对这批请求中严格超过 200 ms 的次数。”版本差异只在**受信应用的 CSV 序列化**，不是改输入事实、换模型、改判分规则或让容器执行目标仓代码。

- before：多插一个空行 → 真实任务拒绝，`serviceCode=SANDBOX_INVALID_SERIES`，清理确认，应用 `review_latency` 的调用记录含 `error.code=SKILL_ERROR`，回答 `计算失败`。不得手写失败步骤替代实际调用。
- after：合法序列 → `{count:6,thresholdMs:200,exceededCount:1,withinBudget:false}`，清理确认，调用成功，回答 `1 次超过 200 ms`。对照 `0,199,200` 应达标，`200,201` 仅 1 次超标。测试禁止固定返回 V2 答案。
- 复用 Sandbox 的参考适配器和 `reviewLatency`，受控调用显式 `controlled:true`，用本次调用实际起止时间、返回值、错误和应用 `runId` 组装可导入的应用记录。若非完整框架 Agent Trace，明确标注“应用侧 Skill 记录”，不虚构模型、plan、费用、MCP 或委派。`runId` 每版独立且传给本次调用；`executionId` 由框架生成。回执只存白名单字段，禁止全局“最后一次结果”。
- 仅在示例受控测试入口替换引擎，入口真正经过 `runInSandbox → v1 → Unix socket → Lifecycle → checkBudget`。测试引擎仅读本次授权的合成 CSV，不实现任意程序执行器。验证 POST/PUT/DELETE 次序、每次独立 scope、一次清理；预取消、停用、超时迟到、清理失败和双故障不误判。异常时未确认清理不得交付可消费结果。

### V3 Observe 导入、来源与审核

使用真实隔离 Observe HTTP：`POST /api/projects` → `POST /api/projects/:id/uploads`（multipart `files`，明确 `timingMode=interval`）→ 按项目和根运行读回 → `POST /api/projects/:id/traces/:traceId/eval-preview`。保留真实 `runId/agentName/createdAt/steps/output` 的最小合成投影，步骤只用已发生的名称、类型、时间和必要错误码；核对已落库而非只看 200。重导不重复计数。保留两个根、同一 Skill、一次执行错误；有文字回答不意味着 Skill 成功。

**受控/模拟运行不得作为真实 `step.sandbox` 导出。** 由本地独立来源索引关联应用运行与本次执行及 `controlled` 标识，不塞进 Observe 扩展字段、Eval batch 或原始步骤参数。只在隔离契约测试验证 `projectSandbox` 与 Observe `projectSandbox` 三字段规则；真正实机证据另验。无 ID、取消、超时、单独清理失败及冲突保守省略。

固定同一 `suite=latency-review`、`caseId=latency-01`、相同脱敏任务输入、相同断言，`variant.label` 为 `before/after`。`caseId` 不是运行 ID。审核人核对实际脱敏回答、两份 `batch` 和独立 `origin`（`projectId/runId/suite/variant/caseId`），警告必须可见。不得回填用户原文或把 `origin` 拼到 batch 中。批准绑定会话、来源、版本、确切批次与审核内容；拒绝、过期、编辑、更换来源或批次均阻止写入。测试材料与真实授权严格分开。

### V4 Eval 保存、比较和回查

现有 `elpis-eval` 的 `/api/proj/agent-eval`：`POST /runs` 首次 `{projectName,batch}`，之后 `{projectId,batch}`；`GET /runs/:runId`、`GET /compare?base=…&candidate=…`。使用现有签名、包装和校验，不关鉴权。只向本轮新建回环服务提交**原样审核的 Observe 批次**；上限 65536 UTF-8 字节，v1 严格步骤 `skill` 只含 `type/name/error?`，错误为 `{code:'SKILL_ERROR'}`。不附执行 ID、Sandbox 码、参数、路径或私有元数据。

固定 `stepsCalled:['review_latency']`、`stepsSucceeded:['review_latency']`、`outputContainsAny:['1 次超过 200 ms']`。预期 before 三项依次通过、失败、失败；after 全过；有效配对 1、修复 1、回退 0、不可比 0。反向比较应为回退；保持同题但变更规则应拒绝比较。模型回答含关键词但仅有计划不能算实际调用；缺步骤/缺回答按真实评分器保留不足，不能伪造。**回答匹配只是断言，不是事实正确性的充分证明**，另核对 V2 手算结果。

重读持久化报告与比较结果。部分成功时保留已确认的报告 ID；请求结果不明先查证，不自动重发创建。无法证明归属则中止，不声称幂等。测试拒绝审核、篡改、错项目、重复运行、断线恢复、重启读取及第二组独立会话互不串联。

### V5 本地证据与公开展示

本地写一份有版本的最小会话索引，至少区分 `sessionId`、快照指纹、RepoMap 报告/声明、Context 报告/知识、`variant`、应用 `runId`、Sandbox `executionId`、Observe `projectId/traceId`、审核状态、Eval `projectId/runId`、可比性与结论。独立 ID 不用一个字符串顶替。每项带来源和阶段状态，未知为未知；禁止存敏感字段、原始异常或原始报告全文到索引。只把**白名单合成展示 DTO**交给页面，固定演示别名，不公开 QA UUID、机器路径或可连接的地址。自动比对页面两版结果与本地受控实测的稳定字段，过滤 ID/时间等动态项但不忽略状态和分母。

## 4. 运行环境与回退

默认在 `elpis` 的 Git 忽略 `outputs/` 下创建本轮唯一短根，先核对真实路径、符号链接、Unix socket 长度和归属；工作副本、HOME、TMPDIR、配置、端口、库、进程和日志隔离。只取各仓批准的源码/锁，不复制 `.env`、本地配置、运行库、用户教程或私有文件。使用现有可信锁定依赖；若缺失只在本轮副本按锁安装，同一仓一次，记录网络要求。目标夹具永不安装、构建或运行。清空继承的模型、云、服务、引擎及测试开关，临时随机凭据，回环空闲端口，只关闭本轮进程。无真实密钥、无已有 Runner、无未授权联网。各仓脚本先看副作用，避免 `npm start` 全量构建、默认端口、外部绑定或自动读取开发配置。

每阶段失败保留脱敏诊断，不跨越失败门禁。回退只移除本次入口和示例、停止本轮子进程、按清单清理本轮资源；不能删共享库、覆盖用户文件或修改历史。若必须联改某产品，先记录具体阻塞及最小替代方案，等用户授权后再按产品原回归标准验收。
