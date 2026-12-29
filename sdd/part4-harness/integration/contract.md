# L1 冻结契约 · controlled v1

主仓 `examples/harness-integration/` 以 `fixtures/vector.json` 为授权合成输入，以 `fixtures/public.json` 为**仅供测试和公开展示**的预期。二者不可互为执行结果。不得从页面、任意路径、网络或产品配置补输入。见 [方案](plan.md) V1–V5。

## 运行边界

主管持有 `qa/`、`fixtures/`、`acceptance/`、文档与生成物；G 持有 `cli.mjs`、`lib/`、`test/`；F 持有 `docs/harness/`、`docs/app.js` 局部与 `ui-test/`。不改包、锁、产品源码或框架运行面。

从示例目录 `node qa/lab.mjs init`：只读相邻五仓固定 HEAD（plan §1），归档后端白名单，复用已有且安装清单匹配锁的可信依赖副本（不是重新校验所有包字节），仅编译副本，生成 `outputs/hXXXXXX/{versions.json,.lab.json,elpis-*,home,tmp,state}`。不自动安装或联网。Node 22.13+ 22.x、Unix、Git、tar；Observe 需要对应 ABI 的 better-sqlite3。若缺依赖，先在单独干净的同版源码副本按锁准备，不能在用户原仓安装。`node qa/lab.mjs run <lab> cli.mjs <command>` 提供白名单环境、HARNESS_LAB 绝对路径、cwd 为示例；非隔离环境只提示准备步骤，不能回退到原仓或已运行服务。`doctor` 只读版本/锁摘要/模块就绪，失败非零。`prepare` 仅到待审；`review <id>` 展示两项后逐项明确决定；`evaluate <id>`、`inspect <id>`、`clean <id>` 独立。G1 可用中间入口至回执。

产品加载前核查 lab 归属、真实路径、版本、目录、拒绝链接。只在 `state/<随机会话ID>` 持久化本会话，拒绝路径及链接；每次短 socket 在 `mkdtemp(TMPDIR + '/s-')` 内，字节 <104；仅本进程启动的 127.0.0.1:0，禁止跟随重定向。每次随机 token，控制日志不输出请求、签名、路径；独立服务进程或等价隔离（防 cwd、Nest 单例、环境串库），finally 关闭。清理只针对可证明归属的会话；全部停止后主管 `node qa/lab.mjs destroy <lab>`。实机、镜像、VM、外网、模型、生产数据、用户配置、现有库/Runner 一律不碰。

## V1–V2 · G1

1. 只写 `files` 三项，禁止执行/安装/构建。排序相对路径与字节的无歧义 SHA-256，分析前后、分派前与冻结材料一致。两仓各自 `dist/repo/snapshot` → reader → `runStaticAnalysis` + 正式报告构造/验证或正式 AnalysisService。分存原报告；保存各自 `id`、报告摘要、来源和同一快照绑定，RepoMap 另核对 `repo.contentDigest`，不假定 Context 有这个字段。不得用名称或空 commit 关联。
2. RepoMap `sections.dependencies.data.graphId` → `graphs[].nodes[].path` 解边 → `claimId` 在已接受静态 `claims`，引用 `src/review.ts:1` 并逐字复核。Context `extractConventionHints` + `validateKnowledgeBatch` → 已接受的 `knowledge` convention/documented/verified，回读 `CONTRIBUTING.md` 行域，应用核对完整固定规则。错误引用、无边、过期、冲突、仅拒绝、异源、改一字节、>= 或 300 全部 **零分派**，至少一个重跑真实分析。对外暴露可测试的分派前检查和请求计数。
3. 仅受信序列化不同：before 多空行、after 每行一整数。每版不同应用 runId 实传 `reviewLatency(createClient(...),csv,{runId,controlled:true})`；实际时间和步骤，不生成模型 Trace。参考 `test/harness3.js`，真实 Elpis 2.2.0 / v1 回环 / Unix runnerServer / Lifecycle / SQLite / `operations/check_latency_budget/main.js`；仅引擎受控，仅登记该任务并读本次授权 CSV。每次独立 scope、POST PUT DELETE、执行 ID 来自框架、清理一次。保留可核查的脱敏顺序、时间、执行 ID、回执和回答，不存 scope/token/inputRef。失败 `SANDBOX_INVALID_SERIES`、SKILL_ERROR、计算失败；成功 6 项中仅 240 > 200，仍超标。0/199/200 为 0，200/201 为 1。取消、停用、迟到、清理失败和双故障保守处理：未确认回收不消费，未知不是成功。受控步骤无 `sandbox`。

## V3–V4 · G2

Observe 副本 `server/dist/src/bootstrap.js` createApp，独占数据库和根，`POST /api/projects`、项目下 `/uploads` multipart files + timingMode=interval；两真实应用根 `runId/agentName/createdAt/steps/output`，GET traces 列表及 `/:traceId` 验证来源、状态、步骤与回答，重导不增。`POST …/traces/:traceId/eval-preview` 提交 vector 的 suite/caseId/input/assert、variant.label 和实际脱敏 output。`{batch,origin,warnings}` 分离；origin.projectId/runId/suite/variant/caseId 对应本轮，不能由编辑者指定。批准绑定实际显示的完整内容、来源、会话、版本、时效；拒绝、错配、修改、过期或缺批准零写入。自动决定仅显式合成测试身份，不得默认同意。

Eval 在副本 cwd 设 `EVAL_DATA_DIR`、限定根、`IP=127.0.0.1,PORT=0,_ENV=test`，`serverStart`，使用 Sandbox `console/protocol.signHeaders()` 的标准签名和 `proj_key: workspace`；检查 HTTP 和 `success/data`（缺项目头即使 HTTP 200 也会 code 446）。`/api/proj/agent-eval/runs` 首次 projectName 后续 projectId + 原样 batch（v1 ≤65536 UTF-8 字节；不附 origin、synthetic、Sandbox 字段、参数、机器路径）。技能仅 type/name/error?.code。GET runs/:runId 重读并验证，GET compare?base=…&candidate=…，检查 `common.valid=1` 和 counts.fixed/regression/incomparable=1/0/0。反向回退 1，改规则 SNAPSHOT 拒比；计划非调用、缺证非成功。持久报告在 dataDir/agent-eval/v1；部分成功保留 ID，结果不明先查证，不能盲重发。互斥防重复，重启/第二会话独立。

## V5 · 本地与公开

版本化最小索引按 plan V5 独立保存证据引用、会话和各层 ID、controlled、审核和结论；分开原报告、预览、审批及库。禁止原始异常/隐私。F 只复制 `public.json` 原样到 `docs/harness/` 作唯一公开数据白名单，固定别名、反例明确区分。真实报告 ID、服务地址、运行目录、授权开关不得出现。中英文始终标注合成演示；审核仅演示。自动比对全部稳定结果（含分母、清理、业务状态），禁止以预期替代实际验收。
