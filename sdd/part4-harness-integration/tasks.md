# 五项目联动 · 任务板与调度

状态：**L5 通过；本地五项目受控联动通过。实机未验，未部署。** 仅主管更新此文件。编号与旧框架 T01–T07、Sandbox S1–S5 无关。

[规格 A1–A7](spec.md) · [方案 V1–V5](plan.md) · [新窗口入口](start.md)

## 人员与成本预算

**目标：两个新本地子会话、三个主工作包 G1/G2/F。** 只在本阶段实际需要时创建。S0 不占用实施会话。主管使用 GPT-6.3 Astra，负责技术决策、共享契约、隔离设施、独立验收、整合、文档和阶段放行。不是让主管先写完再让子 Agent 复述。

- **Grok 4.7 Medium**：L1 通过后使用 Cursor 原生 `Subagent`，`environment:local`、`subagent_type:generalPurpose`、`model:grok-4.7-medium`，首次创建 G1。L2 独立通过后按原 ID `resume` 做 G2，不再传 model。负责后端、连接代码与自动化。
- **Fable 5.2 Medium**：L2 通过且展示契约冻结后，在同一批并行调度中首次创建 F，仍用本地 `generalPurpose`、`model:claude-fable-5-2-medium`。负责产品设计、官网、交互、Demo、前端测试。G2 与 F 不互相等待、不共写产物。
- 核对工具实际返回的 ID 与模型；没有原生调度能力、模型不支持或无法恢复时明确报告，不能模拟、换模型、重复开会话或擅自升档。无需复用上一阶段跨仓长会话。禁止子 Agent 再委派、竞赛、多模型重复审查。修复按归属合并为一包，恢复原 ID；同一问题两轮无进展先诊断，超出预算目标解释原因，新增会话或付费服务先征得同意。
- 主管首次完整读 SDD，后续只传**本包**路径、冻结样例、约束、失败证据和通过标准，不转发全聊天或全量日志。工具结果只留计数、关键断言及证据路径。不给两个实施角色各扫五仓。在同一输入、锁和源码指纹下复用隔离副本、模块构建与两份静态分析；改变输入的反例和独立重放例外。只按变更失效，不跨版本复用测试结论。禁并行安装、共写 `dist`、重复全量构建。
- 每阶段记录实际模型、ID、新建/恢复、工作包、结果；按模型登记可见输入/缓存/输出 Token、计量区间、费率和费用，区分增量与累计，不重计。不可见写「不可得」，禁止估零、按文本倒推，或拿订阅费/示例应用用量充当开发开销。

### 写入权限

以 `elpis/` 为根。五个相邻产品仓默认只读，禁止在原仓安装、启动、构建、写入或改接口；只在本轮隔离副本运行已审核的必要模块及服务。

- **主管**：`sdd/part4-harness-integration/`、`sdd/README.md`、`examples/harness-integration/{fixtures,qa,acceptance}/`、示例 README、根双语 README、`docs/guide/` 相关指南、共享构建/导航协调、最终生成物和验收。L1 划清 QA 设施和 G 代码边界：主管只提供隔离环境、基线和独立断言，不接管连接器。
- **G**：`examples/harness-integration/cli.mjs`、`examples/harness-integration/{lib,test}/`。自有 CLI、各产品连接器、审核/状态逻辑、后端测试。不要改主管夹具、产品原仓、官网或根包配置。
- **F**：`docs/harness/` 下的静态 HTML/CSS/JS/展示数据、`docs/app.js` 中联动入口及必要局部样式、`examples/harness-integration/ui-test/`。不改文档打包器、生成 bundle、G 代码或产品原站。公开目录内不放测试脚本、源码副本和本地结果。
- `docs/index.html`、全站样式或共用文件确需变更时先由主管划出唯一写入者，避免与文档生成冲突。冻结后 DTO 变更先交主管；不允许以 UI 需要为由补造后端事实。

## S0 · 本窗口规划

- [x] 确认六仓角色、现有入口、两类报告差异、Observe 导入与 Eval 严格 v1、Sandbox 实机边界、框架 Pages 触发条件。
- [x] 确定同一合成场景、证据链、写入范围、模型分工、成本纪律、独立验收门禁及新窗口入口。未开发、未启动服务、未运行五仓回归、未发布。

## L1 · 主管锁定环境和契约

- [x] 记录六仓 HEAD/脏文件、运行环境、各仓脚本副作用及允许启动的隔离方式。保护用户已有变更；S0 看到两个分析仓及 Eval 有未跟踪教程，Observe 有 `outputs/`，勿读取、复制或清理。验证独占 QA 短路径、回环监听、socket 上限、临时状态库与可靠退出。
- [x] 定向核对真实模块导出、报告字段、服务启动及签名、Observe 上传和预览、Eval 保存与比较。先验证各个最小入口在隔离副本可用；一份必要构建可复用，禁止把五仓全部回归当作预检。确认没有自动部署、密钥、模型和引擎依赖。
- [x] 新建 `contract.md` 和 `fixtures/`：固定 V1–V5、同源约束、错误/省略规则、应用→Observe→Eval 字段、审核绑定、目录所有权、CLI、静态 DTO、公开字段白名单、反例与独立手算预期。明确真实模块/HTTP 与测试替代层。先记录当前缺口及可复现失败。

放行：**通过**。[契约](contract.md)。六仓 main 与 plan §1 一致；原有主仓 M sdd/README.md、?? 本 SDD，两个分析仓、Sandbox、Eval ?? docs/tutorial/，Observe ?? outputs/。macOS arm64 Node 22.22.0；忽略目录独占 h07gGad，锁清单匹配，五副本各 tsc 一次。分析仓/Eval start 含 web 构建，Observe dev 启双端，Sandbox live/vm/linux 涉实机，均不运行。六仓有 push/手动 Pages，分析仓和 Sandbox 另有 PR 检查；主仓 main 推 docs/**、package.json、Pages workflow 触发，禁止推送。

## L2 · G1 上半程，主管独立复验

**派发 G1**：只读冻结契约、方案 §2 和 V1/V2、主管夹具和指定源码。先写失败用例，完成 `doctor`、双源分析、快照关联、分派前核查、两版 Skill、受控 Sandbox 调用及最小安全会话索引。接口为后续 Observe 交接留位；本包到应用回执为止。只跑关联用例，回传文件、命令、计数、必要输出、遗留和可见计量。

- [x] 主管真实创建 G1 记录 ID。核对实现未从目标执行代码、未读取机器既有配置。两仓实际生成自己的报告；缺一端不得继续。记录各自真实调用路径和证据位置。
- [x] 主管以独立进程重放：同源通过、去边或改约定阻断、错快照阻断；检查被拒时 Sandbox 零请求。实际运行 before/after、200 边界、取消或停用至少一项，核对请求次序、时间、不同 ID、清理、失败与回答，禁止只看摘要。
- [x] 复核合成结果与冻结 DTO。给 F 仅公开样例，包含失败、修复、超标、清理未知、缺证据与不可比，不交原始报告。写入阶段结论再解锁 G2/F。

放行：**通过**。`lib/analyze.mjs` 两仓各自 createSnapshot/openSnapshot；RepoMap runStaticAnalysis/createReport → reports/repomap.json dep-1 src/review.ts:1；Context extractConventionHints/validateKnowledgeBatch/createContextReport → reports/context.json conv-contributing-md CONTRIBUTING.md:1。主管 `node qa/lab.mjs run h07gGad acceptance/upstream.mjs` 初次发现多文件、越界引用误放行，审查另发现双故障输入无空行，原 ID 合并修复。复验去边、额外文件、越界、变更一字节均零请求；两版及两边界共 12 请求，逐次核时序/独立 scope/执行 ID/回收，预取消零新增。83db92dd… 计算失败 → b37a38d4… 超标 1/6。冻结 public.json，比较值仍待 L3 实测。

## L3 · 恢复 G2 与首次 F 并行

**派发 G2**：只传 G1 会话 ID 和增量任务。按 V3–V5 接上真实 Observe、审阅/拒绝、真实 Eval 持久化与比较，完成 `prepare/review/evaluate/inspect/clean` 或等价入口。补异常恢复、并发隔离、重导、来源绑定、脱敏、缺证和回退测试。不得擅自变更公开字段或产品接口。

**派发 F**：只读规格的用户旅程和 A6、冻结展示 DTO、官网局部入口与设计风格。完成英/简中官网入口、纯静态联动体验、前后切换、证据定位、人工审核演示、比较回链、失败与未知态、移动端及纯前端定向测试。不得接真实服务、把模拟冒充运行或在站点中嵌入本地路径。无需构建全站或运行五仓。

- [x] 同批调用，分别记录真实 ID、修改、验证与遗漏。主管检查 G2 和 F 实际差异，按角色复用原 ID 合并纠偏。
- [x] 主管核对真实 Observe 项目两条根运行和来源、审批前 Eval 零写入、批准后两份报告落库及可比结论。检查静态 DTO 与实测的稳定字段一致，脱敏后才交展示层。
- [x] 集中构建已变更目标，验证 CLI 与静态体验入口，复现至少一次未知/故障与恢复。保留失败记录和修复后的复测，不把“已派发”记成“完成”。

放行：**通过**。Grok 恢复 934235f4-814e-455e-b81f-ac53225e1542 完成 G2；Fable 新建 c45a4bcf-04ed-424d-acee-935ff9b26983 完成 F。主管独立 `node qa/lab.mjs run h07gGad acceptance/chain.mjs`：真实 Observe 重启后两条根、before 含 SKILL_ERROR/errorCount 1 且回答「计算失败」、after 回答「1 次超过 200 ms」；审批前 Eval 文件 0，拒绝/过期/篡改零写；批准后 compare valid/fixed/regression/incomparable=1/1/0/0，反向 regression 1，改规则 SNAPSHOT，计划非调用与缺证非成功；第二会话隔离；CLI prepare→synthetic review→evaluate→inspect→clean。静态 DTO 与实测稳定字段一致，`docs/harness/public.json` 与夹具逐字节相同。`npm run docs:build` 仅更新 app.js 缓存参数。`/elpis/` 下官网入口与 Demo 结论页可开。ui-test 20/20。未改产品原仓。实机未授权。

## L4 · 主管独立验收

- [x] **A1–A2** 新会话、干净隔离、按文档最短入口重放。保留源码/锁指纹，可复用已核验只读依赖；新快照与库不复用 G 的结果。V1 双源正反、缺仓、错误版本、错误引用和不执行目标代码有证据。
- [x] **A3** V2 逐次核对真实调用、业务结论、回收、超时迟到、取消、双故障、无调用反例和停用。检查脱敏和控制地址，模拟记录不能成为真实 `step.sandbox`。本地通过不等同于容器隔离。
- [x] **A4–A5** V3/V4 用隔离真实服务做两次独立运行、同题前后比较、反向比较和不可比反例。核对原样审核、拒绝/篡改零写、部分失败不重复建单、真实报告重启读回及来源隔离。至少一次核对 Observe 和 Eval 的真实页面或原生报告入口；记录无法从 UI 验证的范围。
- [x] **A6** 构建最终静态页，用真实浏览器在 `/elpis/` 子路径验证英/简中、1366px 和 375px、键盘、分步、版本切换、缺证据、重置、刷新回链和品牌返回。记录网络、脚本错误及横向溢出；静态对真实 API 请求为 0。明确静态结果不是本机新运行。
- [x] **A7** 复验回退、无残留、无敏感输入、无共享资源操作、未改变包/产品旧行为。执行示例全量测试和受影响的必要回归；没有改动的仓不重复跑全套。记录失败、跳过和理由。
- [ ] **实机条件项，默认不执行**：必须另获专用 Linux + rootless Docker + cgroup v2、经审核固定镜像及合成材料授权。先完成 Sandbox 本身的实机补验，再独立验本链实际分派、回收、真实标记及下游省略。未经授权保持未勾，不阻断其他本地工作。

放行：**本地必选通过**。复用 h07gGad 只读副本与锁指纹，新快照/库。无 lab 的 CLI 退出 1。`acceptance/upstream.mjs`：去边/额外文件/越界引用/改一字节零请求；before 计算失败、after 1/6 超标，12 请求。`acceptance/l4.mjs`：取消/停用/双故障/迟到保守；Observe 原生 HTTP 两条根；并发 evaluate 一成一忙；Eval 原生 HTTP 重读，重复 evaluate 保留原 ID。示例测试 17/17，ui-test 20/20。浏览器 `/elpis/`：1366/375、中英、分步、否决/重置、缺证据、刷新深链、品牌返回；静态资源仅 css/js/json/favicon，API 0，无横向溢出。Observe/Eval 产品前端未纳入副本，只验原生 HTTP。`docs.test.js`「官网能提前预览」失败为 HEAD 既有问题（临时目录未复制 styles.css），其余 4 项通过。实机未授权。下一步 L5。

## L5 · 文档与交付

- [x] 主管同步框架英/简中 README、官网指南、示例说明和证据字段对照。写清准备、运行、手工审核、故障、清理、可选实机授权及每个产品独立使用入口；核对链接和最短路径。若文档改变构建内容，仅增量复验相关页面。
- [x] 新建本目录 `acceptance.md`，按 A1–A7 记录版本、命令、预期、观察、来源、结论、可复现脱敏证据、未验及补验条件。检查所有仓差异、未跟踪文件、`git diff --check`、IDE lint、静态白名单、QA 进程和临时数据清理。
- [x] 更新结论与成本汇总，交付至工作区。明确区分本地五项目受控联动、真实容器、线上部署三者。未经另行授权不提交、推送、部署或发布。

放行：**通过**。已写双语 README、示例说明、`docs/guide/harness-integration.md` 与字段对照；`docs:build` 打包 38 页。浏览器 `/elpis/` 核过首页入口、指南、Demo 中英页脚链接，375 无横向溢出。ui-test 初测因发布后指南链接被当成 Demo 深链失败，恢复 F 原会话后 20/20。示例 eslint 两处未使用导入，恢复 G 原会话后通过。实验室已销毁，静态服务已停。详见 [acceptance.md](acceptance.md)。

## 进度和费用记录

每阶段先验收、补证据并更新任务板，再向用户简报：日期与阶段、实际模型/ID/新建或恢复、范围、命令与通过/失败/跳过、各模型 Token 与费用、限制和下一步。通过后自动继续，不重复征询；失败留在本阶段。中断续做先检查已有证据，避免重复消耗。

- 2026-12-23 S0：GPT-6.3 Astra，定向只读核对后编写 SDD；未调用实施子 Agent。主管会话 ID、输入/缓存/输出 Token、费率及费用不可得。下一步 L1。
- 2026-12-23 L1：GPT-6.3 Astra，未派子会话。示例目录 `node qa/lab.mjs init`、`node qa/lab.mjs run h07gGad qa/smoke.mjs`：分析导出 2/2、受控 harness3 2/2、Observe SQLite health、Eval 签名 projects 空列表通过并退出，IDE lint 清洁。CLI 初始 MODULE_NOT_FOUND；Eval 首测 HTTP 200/code 446，补标准 proj_key 后通过。未验实机、未做跨项目链。以下各阶段主管 ID、各模型输入/缓存/输出 Token（阶段增量与累计）、费率和费用均不可得，除非另有实测注明。下一步 G1。
- 2026-12-23 L2：GPT-6.3 Astra；本地 Grok 4.7 Medium（指定档位，回报 Grok 4.7）934235f4-814e-455e-b81f-ac53225e1542 新建 G1、恢复修复一次。G 报红测 11 失败→11 通过→修复后 12/12；主管独立复验见上，IDE lint 通过。各模型 Token 和费用不可得。实机未授权。下一步原 ID G2 与首次 F 并行。
- 2026-12-23 L3：中断后续做。上一窗口已同批恢复 Grok G2 934235f4-814e-455e-b81f-ac53225e1542、新建 Fable 5.2 Medium c45a4bcf-04ed-424d-acee-935ff9b26983；本窗口未新建实施会话。G 报定向 17/17，F 报 20/20。主管独立 chain.mjs、ui-test 20/20、docs:build、静态入口通过。G 遗留：并发 evaluate 仅会话锁、未注入真实断网。各模型 Token 和费用不可得。下一步 L4。
- 2026-12-23 L4：GPT-6.3 Astra，未派子会话。upstream/l4/chain 新会话重放，示例 17/17，ui-test 20/20，浏览器 `/elpis/` 1366 与 375。docs 预览用例失败记为既有跳过理由。Token 和费用不可得。实机未授权。下一步 L5。
- 2026-12-23 L5：GPT-6.3 Astra 写文档并增量复验。恢复 Fable c45a4bcf-04ed-424d-acee-935ff9b26983 修 ui-test，恢复 Grok 934235f4-814e-455e-b81f-ac53225e1542 清 lint。未新建会话。Token 和费用不可得。结论：本地五项目受控联动通过；实机未验；未提交、推送、部署或发布。
- 2026-12-23 可读性优化（用户反馈“写得不清晰、Demo 看不懂”）：Fable 5.2，未派子会话。Demo 增加背景三步、名词说明、每步“问题 + 分工”、结论页修复前后对照与直接回答，三点说明移到正文之后，反例标为进阶；首页入口卡和指南按“做什么 → 例子 → 两种体验 → 本地运行”重写，事实、命令、版本和路由未变，`public.json` 未动。`node --test examples/harness-integration/ui-test/harness-demo.test.mjs` 21/21（新增 1 项），`npm run docs:build` 38 页，`npm run lint` 通过。本地预览核过中文 1366 与 375（无横向溢出）、首页入口、指南；英文页与浅色主题只有自动测试覆盖，未在浏览器查看。未跑 `npm test`（仅文档与静态页）。未提交、推送或发布。
