# Part 5 · Elpis 3.0 · 实施与验收

[产品决策](product.md) · [规格](spec.md) · [方案](plan.md) · [任务板](tasks.md) · [后续会话](start.md)

## 任务板

一次只执行用户指定的编号。Part 4 的 T01–T07 和五项目联动专项各自保留历史结论。

| 编号 | 状态 | 范围 | 完成证据 |
| --- | --- | --- | --- |
| V3-01 | [已完成](v3-01.md) | 最小只读能力查询 | 2.2 基线、可回放 JSON、真实绑定与缺失反例、兼容性回归 |
| V3-02 | [已完成](v3-02.md) | 同一能力供传统入口和业务 Agent 使用 | 两条路径复用实现和权限，公开字段一致，拒绝与错误路径可回归 |
| V3-03 | [已完成](v3-03.md) | 面向 AI 的正式查询与验证接口 | 全新会话用 CLI 找到规则、证据和验证方式。按需补 MCP 与 Skills，接口遵循相同权限 |
| V3-04 | [已完成](v3-04.md) | RepoMap 与 Context | 一次跨模块改动可返回受影响关系、历史依据、相关验收用例和不确定项 |
| V3-05 | [已完成](v3-05.md) | Observe 与 Eval | 复现真实失败、审核候选用例，修复前后按同一标准核验，保留失败反例 |
| V3-05A | [已完成](v3-05a.md) | 单项目独立交付 | 本仓库和独立安装均可从零生成 RepoMap 与 Context 证据，无需外部 Elpis 项目 |
| V3-06 | [已完成](v3-06.md) | Sandbox 与受控调用 | 任务登记、输入授权、限额与回收内置。仓库、干净副本及空项目均完成真实容器验证 |
| V3-06A | [已完成](v3-06a.md) | 整理能力模块 | 能力实现集中到一个目录，离线查询、真实绑定、公开入口和独立安装保持兼容 |
| V3-07 | [工程验收完成，产品价值持续验证](v3-07.md) | 真实项目及独立开发者验证 | 两个应用各四组工程对照通过。[真实试用与选型记录](v3-07-study.md)待补 |
| V3-08 | [本地发布准备完成](v3-08.md) | 发布准备 | 3.0.0-rc.0 已完成试装、升级与回退。Docker 复验已在 [V3-09](v3-09.md) 补齐，正式发布另行决定 |
| V3-09 | [工程验收完成](v3-09.md) | 依赖安全与 Docker 实机复验 | 两棵生产树均无 critical，三轮容器实测通过。剩余高风险告警待发布前处理 |
| V3-10 | [工程验收完成](v3-10.md) | 业务验收可靠性 | 独立核实对象、身份范围、返回与回答。证据缺失或归属不清时保留不可判定 |
| V3-11 | [工程验收完成](v3-11.md) | 注册和绑定一致性 | 按实例定位覆盖，按独立版本核验绑定。五组两版归档实调对照通过 |
| V3-12 | 进行中 | 权限、运行数据与 Trace 可靠性 | 数据归属、输出边界、持久化状态及有界失败处理 |
| V3-13 | 待开始 | 运行时按需装配 | 普通 Job、Server 无闲置 AI 初始化，旧应用兼容 |
| V3-14 | 待开始 | 影响分析及声明成本 | 新鲜度、覆盖范围、自动取证与维护成本 |
| V3-15 | 待开始 | 真实 AI 开发效率 | 多档模型、四组、三类任务和独立验收记录 |
| V3-16 | 待开始 | 最终架构审查及 RC2 准备 | 原则复核、兼容性、可回退的独立候选包及发布建议 |

## 施工单

### V3-01　完成最小只读能力查询（首次启动执行到这里）

**交付内容**　一个普通查询能力、一个真实通过现有注册机制绑定的 Agent / Skill 样例、一条能输出 JSON 的本地验证命令、一组正反例测试和 2.2 基线记录。先写失败测试，再做最小实现。只在测试中固定样例 ID，Core 中不得硬编码业务名。

1. 记录 2.2 在不改业务代码时已能查询哪些信息、还需读哪些文件，保存可复现步骤。若未做模型对照，明确标记未测，保持基线可回放。
2. 让项目声明 `project.query` 并关联已有实现和契约。通过真实扫描器或注册逻辑获取 Agent / Skill 的绑定信息。没有业务 Agent 时依然能查询传统能力。
3. 提供按 ID 查看能力的入口，至少返回能力标识、用途、契约或引用、实现引用、消费者与绑定状态、证据来源、已知缺口。精确字段名和内部目录由实现决定。
4. 输出以下测试矩阵，正反例可由同一条样例命令切换。查询本身不得执行目标业务。首轮不需要模型密钥、Docker 或外部平台。
5. 更新文档、命令及任务板。报告新增人工声明数量、重复信息及下一轮可删除的开销。不要顺手进入 V3-02。

| 验收场景 | 必须观察到的结果 |
| --- | --- |
| 无业务 Agent 的传统应用 | 仍能查到能力，无需调用模型 |
| Agent 声明的 Skill 已注册 | 查到 Agent、Skill 和能力之间有依据的关系，无执行证据时不得声称调用成功 |
| 声明存在，实际未注册 | 输出精确的缺失引用及来源，避免静默忽略 |
| 注册信息不可用 | 明确未知，区别于已确认缺失 |
| 未知 ID 或重复能力 ID | 明确且可断言的错误，无静默覆盖 |
| 带模拟密钥和私有字段的样例 | 输出不含这些字段，业务处理函数执行次数为零 |
| 旧应用未声明 Capability | 原行为与已有回归测试保持兼容 |

### V3-02 · 共享项目摘要查询

依据 [spec](spec.md) 与 [plan](plan.md)，只执行 V3-02。测试先行，逐项记录验收和适用范围。

- [x] 旧版基线、首轮失败、可选受权绑定、原只读查询回归。
- [x] 普通 HTTP 与真实 Agent / Skill 共用业务读取、权限和公开结果。覆盖字段规则变化、缺少授权、伪造身份、并发隔离、项目不存在及内部错误。
- [x] 核对真实调用与模型回答的差异，复验旧 Dashboard 菜单数据、包外使用和全量回归。
- [x] 记录应用副本验证、复现步骤、局限及声明成本。停在 v3.0.0，不启动 V3-03。

### V3-03 · 从仓库入口独立复验

依据 [spec](spec.md) 与 [plan](plan.md)，只执行 V3-03。

- [x] 锁定 V3-02 基线，在旧构建复现缺口，完成只读查询和文件核验。
- [x] 共用公开声明，验证无应用启动、无命令执行、未知装配、伪造数据、断链与越界。
- [x] 新进程从仓库指引发现验证方法，实测归档安装、独立验证及回归反例。
- [x] 隔离全量回归，记录复现、局限与成本，停在本地 v3.0.0。

### V3-04 · 跨模块影响与中文任务

依据 [spec](spec.md) 与 [plan](plan.md)，只执行 V3-04。

- [x] 锁定基线，复现中文任务和跨模块查询缺口。
- [x] 集成真实静态依赖、规则与历史决策、独立用例位置。区分条件装配、注册缺失和未知。
- [x] 验证过期、断链、范围、歧义、输出最小化和传统应用降级。做一次可观察的跨模块变更实验。
- [x] 验证归档、专项、隔离全量及可复现性，记录成本和限制，停在 v3.0.0。

### V3-05 · 从运行失败到已审核回归

依据 [spec](spec.md) 与 [plan](plan.md)，只执行 V3-05。

- [x] 记录基线与旧产物反例，核实执行分类、反馈审核和评分边界。
- [x] 实测版本、能力与委派归属，旧数据与同名误判、敏感字段、待审、拒绝、篡改和不可比较。
- [x] 同一批业务用例独立检查执行、数据和回答。保留失败对照并验证修复。
- [x] 复验真实编排、归档与隔离全量，记录适用范围及复现步骤，不进入 V3-06。

### V3-05A · 单项目独立交付

依据 [spec](spec.md) 和 [plan](plan.md)，只补齐 V3-05A。

- [x] 在无同级项目的副本复现跳过项和生成命令缺口。
- [x] 内置直接依赖提取、知识引文校验、快照生成和重建复核，验证旧数据与错误路径。
- [x] 验证只安装 Elpis 的消费端、全量测试及包外接口，更新产品入口和复验记录。

### V3-06 · 内置 Sandbox

依据 [spec](spec.md) 和 [plan](plan.md)，只执行 V3-06。

- [x] 基线、源码审查和失败反例，保持 2.2 适配器与调用协议。
- [x] 登记与授权、输入与限额、执行与清理、拒绝路径、并发隔离及真实 Skill 编排。
- [x] 使用本机临时容器单列验收，检查资源限制、回执及清理。
- [x] 独立归档、专项与全量回归，更新使用指南、任务记录和风险。

### V3-06A · 整理能力模块

依据 [spec](spec.md) 和 [plan](plan.md)，只执行 V3-06A。

- [x] 保存构建、回归、CLI 及公开导出基线，补离线调用和归档回归。
- [x] 移动七个文件，更新内外引用，核对依赖方向和实现差异。
- [x] 修订源码链接及架构说明，复核示例快照变化。
- [x] 完成专项、全量、独立安装和文档验证，记录结果与边界。

### V3-07 · 真实项目与独立选型

依据 [spec](spec.md) 和 [plan](plan.md)，本次只处理 V3-07。

- [x] 核实两份项目源码和 2.2 锁定依赖，冻结四组任务和业务判据，先验证失败反例。
- [x] 只在副本构建及验证 Resume Studio、AI Radar，执行传统业务、Agent 失败与交接维护对照。
- [x] 验证工程结果、复现步骤、回归与局限，准备独立开发者实验和记录模板。
持续验证（独立于工程验收）

- [ ] 收到并核对真实独立任务的选择记录，区分工程结论和开发者采纳。
- [ ] 不同能力的模型在相同预算和验收条件下完成任务，比较各组的相对增益。

### V3-08 · 本地发布准备

依据 [spec](spec.md)、[plan](plan.md) 和本任务板，仅实施 V3-08。

- [x] 先验证候选版本、官网预览、归档和轻量入口的缺口。
- [x] 提供单包接入、可复制的传统业务和 Agent 示例及独立复验。
- [x] 补双语入口、AI 接手、升级与回退步骤、兼容性清单和工程基准。
- [x] 演练安装、升级、回退，完成构建、专项、全量和干净环境验收，记录边界。

### V3-09 · 生产依赖与 Docker 实机复验

依据 [spec](spec.md)、[plan](plan.md) 和本任务板。仅执行 V3-09。

- [x] 核对旧包校验值，记录全量测试和生产审计基线，恢复本机 Docker 并单独复验旧包。
- [x] 固定前端请求契约，先验证旧版失败，审查直接与传递依赖和兼容修复路径。
- [x] 处理 Axios 与生产 critical 项，检查其余告警、锁文件、请求和生产构建。
- [x] 完成专项、全量、独立安装、升级回退、应用与实机对照。记录结果、失败、残留风险与复验步骤。

### V3-10 · 业务验收可靠性

依据 [spec](spec.md)、[plan](plan.md) 和本任务板，仅实施 V3-10。

- [x] 先验证同结果错对象、错误身份、否定回答及多次执行，冻结旧行为与新旧判定差异。
- [x] 将严格业务判据纳入独立审核，验证内容变化、冲突、降级、缺失与脱敏。
- [x] 在真实分派和访问边界核实对象与身份，验证执行、结果、整段回答及重试、委派、版本和运行归属。
- [x] 完成公开类型、独立安装、专项、全量、文档与干净副本复验，记录风险和成本。

### V3-11 · 注册和绑定一致性

依据 [spec](spec.md)、[plan](plan.md) 和本任务板，仅实施 V3-11。

- [x] 固定旧查询形状和调用优先级，先复现覆盖无诊断、标记错位和同名工具重复暴露。
- [x] 增加可定位的注册冲突诊断，保留旧包装路径，统一模型声明与实际分派。
- [x] 核实当前名称、ID、实现和预期版本，验证无标记、缺失、跨上下文及历史执行边界。
- [x] 验收真实装配、公开入口和独立安装。完成专项、全量、文档更新及干净副本复验。

### V3-12 · 权限、运行数据与 Trace 可靠性

依据 [规格](spec.md)、[方案](plan.md) 和本任务板，仅实施 V3-12。

- [ ] 固定现有协议和受信服务端兼容行为，先复现跨身份、敏感字段与存储故障。
- [ ] 应用提供身份、授权和回答策略，核实普通、流式、记忆、委派与 Trace 边界。
- [ ] 区分业务终态和存储状态，复验快照、限额、延迟、连续失败、超时、取消、恢复及关闭。
- [ ] 验收独立归档、公开类型、专项、全量和干净副本，更新指南及风险记录。

### V3-13 至 V3-16 · 待执行

各项开工时按 [spec](spec.md) 和 [plan](plan.md) 分别冻结验收条件、复现反例、实施、复验并更新记录。只执行当次指定编号。

- [ ] V3-13　比较传统应用与 AI 应用的装配、资源和兼容行为。
- [ ] V3-14　新增调用方后检查严格与快速查询，记录覆盖缺口与人工声明成本。
- [ ] V3-15　开展受权的跨模型独立开发试验，按原始数据给出增益和不确定项。
- [ ] V3-16　复核两条最高原则、未结风险与 RC2 归档，给出正式发布建议。

## 工程验收与保护

- 使用 npm 和仓库锁文件。测试读取 dist，先 npm run build，再跑针对性用例和 npm test。TypeScript 变化后重新构建。V3-05A 起控制器测试自建临时应用。复验此前提交时仍使用隔离副本，防止旧测试改动同级 elpis-demo/dist/modules。
- 每项结束记录分支和提交、改动、命令、通过 / 失败 / 跳过、基线问题及风险。未跑、模拟、实机和生产结果分别写明。任何自动修复不得改低独立验收标准。
- 仅在 elpis 仓库内实施。不要覆盖用户改动、改同级仓库、提交凭据、推送远端或发布 npm。若尚无目标仓库写权限，先完成可行的只读检查，再报告实际权限缺口。

## V3-01 验收记录 · 2026-12-27

**本地验收通过。** 从 `main@af9d26a` 创建独立工作树和 `v3.0.0`。SDD 起始提交 `2365ba2`，实现与测试 `f50ae7a`。合入范围为本轮 Part 5、SDD 索引增量、查询实现和回归。保留原工作区的 Part 4 记录及未提交状态。版本仍为 2.2.0，未改依赖、配置、鉴权、HTTP、SSE、Trace、同级仓库，未发布或推送。

- [x] [回放基线和七项验收矩阵](v3-01.md)覆盖传统能力、真实注册、改名缺失、未知、重复与未知 ID、敏感字段和零业务执行。旧应用兼容性由原有回归及归档消费端另验。
- [x] [Core](../../app/capability/definition.ts) 校验 ID 和公开字段。[Nest 适配](../../app/ai/capability-bindings.ts) 分别读取已有扫描器，保留独立的来源和缺口。无新执行入口。
- [x] 实测 2.2 上新增查询用例 8 项、Job 用例 1 项均失败，缺少查询接口。实现后 9 项通过。追加损坏元数据反例，复现非字符串 Agent 名进入输出。修复后 10 项通过，含多 Agent、同名 Tool、跨 Job 移除 Skill 和初始化前后差异。
- [x] 记录 [1 条声明的成本、风险与下一项建议](v3-01.md)。V3-02 至 V3-08 均未启动。

### 验证命令与结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。所有通过数有重叠，全量包含专项。

| 命令 | 结果 |
| --- | --- |
| `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build` | 按锁安装，旧版和每次 TypeScript 变更后构建通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/public-api.test.js test/ai/eval.test.js` | 2.2 基线 12 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/capability/query.test.js test/job/job.test.js -g V3-01` | 10 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' 'test/ai/**/*.js' test/job/job.test.js test/release/package.test.js` | 161 通过，含本地 npm 归档、CommonJS、原生 ESM、TypeScript 包外消费 |
| 隔离工作树 `npm test` | 基线 206 通过 → 本轮 216 通过，0 失败，0 跳过 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，站点 38 页，构建无跟踪差异 |

基线首次全量 199 通过、7 失败。沙箱拒绝 `127.0.0.1` 监听，后续请求缺少服务。允许本机临时端口后同一基线全部通过。两版均保留前端模块类型警告。独立构建 `af9d26a` 比对根入口和 Nest 入口，运行时导出分别从 23 增至 24、20 增至 21，仅增加 `queryCapability`。

**隔离复验**　仅在临时副本运行全量，避免 [控制器测试](../../test/controller/project.test.js) 改名真实 demo 的目录。在独立父目录中放置框架副本 `elpis/`，同级仅创建临时 `elpis-demo/`。后者的 `config/config.default.js`、`config/config.local.js` 都导出空对象，`model/local/model.js` 导出 `{ name: 'Local', desc: '', homePage: '/', menu: [] }`，`model/local/project/demo.js` 导出 `{ name: 'Demo' }`。在框架副本按表中顺序安装、构建和运行测试。查询样例另用独立临时目录，不复用这套控制器数据。

**未验证**　仅验证受信合成应用和框架现有回归。未做真实应用迁移、11 项业务复验、外部模型、真实容器、生产数据库、五平台联调或跨模型对照。模型增强后的收益、Token 与人工节约、独立开发者采纳均未知。

## V3-02 验收记录 · 2026-12-27

**本地验收通过。** 分支 `v3.0.0`，基线 `a26e6d8`，规格、方案和施工单 `e201517`，实现及回归 `49b5cd9`。[复验矩阵、隔离脚本和声明成本](v3-02.md) · [应用接入](../../examples/project-query/README.md)。未合并、推送或发布，未改其他仓库、版本号或依赖。V3-03 待开始。

**改动**　根入口及 Nest 入口新增运行时导出 `bindCapability`、`CapabilityError`、`ProjectService` 和相关类型。按应用选择启用项目摘要模块和 Skill。服务端逐次校验身份与项目权限，投影后再返回。旧详情继续提供菜单，通用 Agent HTTP 不获得业务授权。未更改原编排、鉴权、Trace、SSE 或 Job 协议。

**先失败再修复**　旧构建上的 3 项绑定用例因缺少接口失败，集成测试在初始化时发现未导出 ProjectService。示例初次编译遇到 TS1479，调整示例为 NodeNext 后通过。追加反例复现了模型回填把 120 字描述压缩为 40 字加省略号、投影返回 undefined 时误判成功。仅为摘要 Skill 关闭回填压缩，绑定层拒绝无输出的投影。归档初次写入默认 npm 缓存受限，改用临时缓存打包，在获准的临时应用目录完成离线安装。

### 验证命令与结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。下列统计有重叠。

| 命令 | 结果 |
| --- | --- |
| `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build` | 锁文件安装，基线与最终版本均成功 |
| `node test/capability/sample.js registered project.query` 和 `missing` 模式 | 报告已注册与缺失。两种情况下项目与 Skill 调用数均为零 |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' -g V3-02` | 19 通过，包含无业务 Agent、伪造授权、并发和模型误报 |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' 'test/ai/**/*.js' test/job/job.test.js test/release/package.test.js` | 180 通过，覆盖归档的 CommonJS、原生 ESM、TypeScript 和调用者必传检查 |
| 仅隔离副本 `npm test` | 基线 216 通过 → 最终 235 通过，0 失败、0 跳过。使用文档脚本从 `49b5cd9` 干净导出再跑，仍为 235 通过。两版均有前端模块类型警告 |
| `npm pack --offline`、临时应用 `npm run build:modules`、本机 `serverStart()` 复验 | `elpis-demo@f55bd6f` 已提交源码子集通过。验证签名、登录守卫、项目权限、摘要、模型回填及旧菜单。真实 demo 工作区状态前后一致 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，站点 38 页，无跟踪产物差异 |

**范围与风险**　只对公开摘要承诺一致性。旧路由需独立授权，调用方仍须隔离会话，控制其他工具和可公开的文本。未实测浏览器页面、整站迁移、数据库登录、外部模型、生产流量、跨模型收益或平台联动。保留 1 份业务声明，后续优先核验其路由、实现和测试引用是否过期。

## V3-03 验收记录 · 2026-12-27

**本地工程验收通过。** 分支 `v3.0.0`，基线 `7903391`，规格、方案和施工单 `7236e72`，实现、指引和回归 `b5bffd3`。[从空白环境接手](v3-03.md) · [CLI 回归](../../test/capability/cli.test.js) · [应用接入](../../examples/project-query/README.md)。本轮只改 Elpis，未合并、推送或发布。版本仍为 2.2.0，锁文件仅增加本包 bin 映射。V3-04 待开始。

**实现和成本**　把示例原有 1 条声明移到 [公开 JSON](../../elpis.capabilities.json)，追加规则、历史证据两个路径和 1 条 npm 验证脚本。CLI 和应用共用 Core 的公开字段、重复 ID 检查、未知注册语义。按需使用 `loadCapabilityDefinition` 的应用要随部署提供声明。旧应用保留原方式。引用、Skill 名和 npm 脚本仍需应用维护。无新增依赖、授权路径、远程执行、MCP 服务或重复 Skill。

**失败与改正**　旧构建上 CLI 及包外新增用例 8 项失败，缺命令产物和 bin。首次联测 172 通过、1 个初始化钩子失败，原因是临时应用目录创建前就复制声明。调整复制顺序后通过。另加两个先失败的回归，修复用例断开仍建议运行脚本，以及文件系统无法检查时误报缺失的问题。离线安装曾受 npm 缓存权限和运行额度限制，恢复后完成了最终归档安装与二进制入口复验。

### 命令与结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。下列通过数有重叠。基线和最终版均有既有的部分依赖引擎、弃用及前端模块类型警告。

| 命令 | 结果 |
| --- | --- |
| `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build` | 基线及最终干净副本按锁安装、构建成功 |
| `_ENV=local ./node_modules/.bin/mocha test/capability/cli.test.js test/release/package.test.js -g V3-03` | 10 通过，含帮助、只读查询、字段筛选、异常路径、断链、越界、伪造证据和归档命令 |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' 'test/ai/**/*.js' test/job/job.test.js test/release/package.test.js` | 190 通过，含 CommonJS、ESM、TypeScript 包外消费和旧应用接口 |
| 隔离 `npm test` | 基线 235 通过 → 从 `b5bffd3` 全新归档复跑 245 通过、0 失败、0 跳过。沿用 [V3-02 隔离脚本](v3-02.md)，同级只有合成应用 |
| `npm pack --offline` 后在临时消费端 `npm install --offline --no-save --ignore-scripts --no-audit --no-fund` 安装该归档 | 未接入时返回 `MANIFEST_NOT_FOUND`。接入传统应用 `invoice.total` 后，真实 `node_modules/.bin/elpis`、程序 API 及单独的 `npm run verify:invoice.total` 通过，未泄露附加私有字段 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，站点 38 页，无站点产物差异 |

**接手复验**　在干净副本用独立进程读取 AGENTS.md，给 CLI 子进程空环境。先读帮助，再按“项目摘要”用途匹配 ID。用 show 找到权限规则、业务实现、历史限制和独立用例。verify 返回四项文件可访问、业务验收尚未运行、建议的脚本参数。人工核对脚本及前后置钩子后，独立运行 `npm run verify:project.query`，16 通过。CLI 无权从本地声明推断实际注册或用户权限。

**反例**　在隔离副本移走用例，CLI 退出 3，`checks.verify` 为 `missing` 且命令为空。恢复文件后，临时让示例忽略首页开关，四项文件检查仍成功且保持 `not-run`，业务验证 13 通过、3 失败，准确检出多返回的字段。还原并重建后 16 通过。故障只在副本引入。

**未验与后续**　新进程复验覆盖了仓库内信息能否被找到。未实测外部 AI 的独立会话、跨模型收益、生产部署或全量应用迁移。文件检查不解析代码符号、不鉴定历史报告的新鲜度。后续可在 V3-04 核验跨模块影响及过期依据，当前阶段保持只读。

## V3-04 验收记录 · 2026-12-27

**本地验收通过。** `v3.0.0` 基线 `3fd42f9`，规格、计划与施工单 `53721ea`，实现、复验指引和测试 `39fc934`。[维护与复现](v3-04.md) · [实现](../../app/capability/impact.ts) · [测试](../../test/capability/impact.test.js)。保留 2.2.0 和锁文件，未增加依赖，未合并、推送、发布或修改其他仓库。V3-05 待开始。

**交付**　`capability impact` 按公开用途或精确 ID 查询。`queryCapabilityImpact` 可叠加已有 Nest 上下文的注册信息。`createCapabilitySnapshot` 为已审查的数据生成可复验记录。将项目查询服务从模块文件中分离，保持原导出、HTTP、Skill 与授权行为。分离后更新旧指引的源码链接，保留各轮历史结论。

**取证**　仅用 `git archive` 读取 RepoMap@142de03、Context@69ee03d 的已提交源码，分别在临时目录按锁文件离线安装并执行 `npm run build:modules`。真实静态分析在同一份五文件快照中找到模块第 3 行指向查询服务的 `dep-1`，Context 引用校验接受 3 项，拒绝 0 项。真实 Context Pack 对“调整项目摘要的首页字段”原始匹配为 0，本次在 Elpis 接口补足中文匹配。未修改平台分词器。重复生成和从干净提交再生成的公开记录逐字节一致。

**故障与修正**　旧产物新增用例 7 项失败，缺少命令、公开 API 和快照。首次联测 58 通过、1 失败，“旧菜单”相关决策排在通用规则之后。排序剔除已用于定位能力的词后修复。生成接口、来源标记和路径越界反例先失败后通过。编译中修复跨模块类型导出和数组元素类型收窄。独立应用初次误用框架同名 package.json 触发包自引用，改用独立消费端包名后通过。

### 验证结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。统计互有覆盖。

| 命令 | 结果 |
| --- | --- |
| `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build` | 基线和最终独立副本按锁安装并编译通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' -g V3-04` | 8 通过，含纯中文、歧义、旧证据失效、损坏或越界、传统应用、真实缺失注册 |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' 'test/ai/**/*.js' test/job/job.test.js test/release/package.test.js` | 198 通过，含归档、根入口、Nest、CommonJS、ESM 和类型检查 |
| 独立副本 `npm test` | 245 通过 → 从 `39fc934` 全新导出后 253 通过，0 失败、0 跳过。保留已有依赖引擎、弃用和前端模块类型警告 |
| `npm pack --offline`、解包后查询旧菜单 | 在本仓命中 decision，离线注册未知、验收未运行，包未夹带示例快照或生成脚本 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，站点 38 页，无站点产物差异 |

**变更实验**　在隔离副本强制始终返回首页字段。文件核对仍全部存在，影响记录变为 `stale`，不再返回旧依赖和知识行。`npm run verify:project.query` 14 通过、3 失败，均捕获多出的 homePage。还原后记录恢复 `matched`，17 通过。在独立临时应用加载真实 Nest 模块，按名称保留 Agent 引用、只移除 Skill，两次查询均有 1 条静态边与 3 条依据，注册由 `registered` 变成 `missing`。未把静态匹配作为实际调用证明。

**成本与范围**　沿用 1 份能力声明，另存 1 份可选公开快照。应用维护取证范围和 3 个标题与引文定位条件，边、行号和摘要自动生成。只覆盖示例的直接依赖，不保证发现新增消费者、间接链路或跨仓影响。文件摘要不证明证据来源可信。未测外部模型、跨模型收益、Windows、生产应用与五平台端到端。后续可在 V3-05 以真实运行记录验证失败归因，当前未开始。

## V3-05 验收记录 · 2026-12-27

**本地验收通过。** `v3.0.0` 基线 `6ac64f5`，规格、计划和施工单 `a00dfce`，实现、测试及复验指南 `15fe0b9`。[复验步骤](v3-05.md) · [观察](../../app/ai/trace/capability.ts) · [对照](../../app/ai/eval/capability-regression.ts) · [落盘用例](../../test/capability/replay.test.js) · [边界测试](../../test/ai/capability-regression.test.js)。包版本保持 2.2.0，无依赖、锁文件、HTTP 或平台协议变更。未合并、推送、发布或修改其他仓库。V3-06 待开始。

**定位与判定**　服务端按需给已注册的 Skill 绑定现有能力声明和部署版本。执行器只在分派时截取公开 ID、实现引用和版本。观察接口在根运行和委派子树中保留实际调用及失败位置。比较接口沿用已有审核与断言，追加经过本次审核的完整结果检查。旧 Trace 无需迁移。缺少版本或无法确定唯一一次直接执行时不判定修复。

**失败与改正**　新用例初跑 1 通过、6 失败，含委派测试缺少内置工具接线。补齐测试接线后在旧产物仍有 6 项失败，确认未记录执行绑定、缺少观察与对照 API。实现后 7 项通过。追加审核前内容被改写的反例时 8 通过、1 失败，提前核验候选 ID。复查又发现无效规则在比较时抛错、共享校验过早读取无关候选，以及比较端对无关候选读取正文的问题。保留反例，恢复先筛审核身份再读取内容的顺序，无效规则不能沿用旧确认。

### 验证结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。各项统计互有覆盖。基线与最终版均有既有的依赖引擎、弃用和前端模块类型警告，其中部分构建依赖声明的 Node 22 最低补丁版本为 22.22.3。

| 命令 | 结果 |
| --- | --- |
| `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build` | 基线及最终干净副本按锁安装、编译成功 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/capability-regression.test.js test/ai/feedback.test.js test/capability/replay.test.js` | 26 通过，含真实委派、校验拒绝、未注册、同名和旧数据、独立审核、缺失版本、重试、退化及持续失败 |
| `npm run verify:project.query` | 18 通过，保留原有 HTTP、权限、Skill 和流式验证，增加同批回放。V3-04 的首页字段影响查询仍为 `matched` |
| `_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' 'test/ai/**/*.js' test/job/job.test.js test/release/package.test.js` | 209 通过，含 npm 归档、CommonJS、原生 ESM、TypeScript 及旧接口 |
| 隔离 `npm test` | 从 `6ac64f5` 的 253 通过到 `15fe0b9` 的 264 通过，0 失败、0 跳过。使用 [V3-02 隔离脚本](v3-02.md)分别导出，只有临时同级合成应用 |
| `npm pack --offline` 后解包，在独立 ESM 消费端读取合成 Trace | 未审时返回 `not-reviewed`，模拟审核后得到 `fixed` 与 `still-passed`，输出不含项目正文 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，站点 38 页，无站点产物差异 |

**同一批次对照**　在临时应用分别启动两轮 Nest，固定成员、数据、模型回答和四字段预期，实际注册并调用项目查询。落盘后重新加载四次运行。旧配置 `policy-v1` 给 demo 多返回 `homePage`，虽执行与回答均符合旧断言，业务判定为 `result-mismatch`。关闭首页规则的 `policy-v2` 通过。无首页的 control 两轮均通过。比较后重新读取旧文件，确认原失败仍在。保留可重放反例，不提交临时 Trace。

**平台对照**　通过 `git archive` 只读提取 Observe@53907fc 和 Eval@a968e5d，各自在临时目录按锁离线安装，执行 Observe 的 `server` 构建和 Eval 的 `npm run build:modules`。将上述四份合成记录交给真实 `classifyExecution`，四次均为 `succeeded`，另核实执行抛错、缺失注册及拦截分类。仅按 v1 允许字段投影后，`batchSchema` 和 `evaluateAgent` 对四次的调用、成功和回答均判通过。额外绑定字段被严格格式拒绝。应用端保留结构化结果检查，不向平台透传原始 Trace。

**成本与限制**　每个接入 Skill 复用已有声明，另由部署端提供公开版本。每个回归例需要独立业务预期和审核决定。框架提供模型从源码中无法确定的实际调用归属与验收结果。版本真实性、审核身份、授权和两轮环境一致性由应用保证。仅覆盖单轮文本、唯一直接调用和完整 JSON 结果。使用合成数据、固定模型传输和模拟审核。未试生产故障、真实人工审批、外部模型收益、平台服务或数据库端到端。

## V3-05A 验收记录 · 2026-12-28

**单项目本地验收通过。** 从 `v3.0.0@833108d` 开始，产品决策与 SDD `8df122e`，实现、使用指南与测试 `b09f1d0`。[单项目取证](v3-05a.md) · [源码分析](../../app/capability/repomap.ts) · [引用与快照](../../app/capability/analysis.ts) · [回归用例](../../test/capability/standalone.test.js)。未修改包版本、依赖、锁文件或原有影响快照。未改其他仓库，未合并、推送或发布。

**交付**　`capability snapshot` 与 `generateCapabilitySnapshot` 可从空白应用提取直接引用、校验知识引文并生成 v1 记录。`capability snapshot --check` 重新扫描目标范围，覆盖新增调用者。日常 `impact` 保留原有快速校验方式。示例脚本去掉两个外部工程路径，生成结果与原快照逐字节相同。控制器测试改用两个临时模型、三个项目和嵌套菜单，不再依赖或改名同级项目的模块目录。原有联动演示标注为 2.2 历史资料。

**失败与修正**　无同级工程的旧提交上，8 个控制器用例全组跳过。新取证测试首次 6 项失败，旧 CLI 返回用法错误。实现中修复 TypeScript 引文类别索引类型。前 6 项转绿后，新增用例暴露 `./src/`、相对实现引用与资料路径不能一致匹配的问题。统一处理相对前缀和目录末尾斜线后，7 项均通过。上级目录、歧义、损坏和符号链接反例仍按预期拒绝。

### 验证结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。统计互有覆盖。旧提交和最终副本均保留既有构建依赖 Node 版本、弃用与前端模块类型警告。

| 命令 | 结果 |
| --- | --- |
| 分别 `git archive` 导出 `833108d`、`b09f1d0`，执行 `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build`、`npm test` | 两轮均只有 Elpis 一个工程。基线 256 通过、8 跳过。最终 272 通过、0 失败、0 跳过。工作区全量同样 272 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/controller/project.test.js 'test/capability/*.test.js' test/release/package.test.js` | 77 通过，含 CLI、程序入口、真实 HTTP、独立归档、CommonJS、ESM、TypeScript 及旧接口 |
| `node dist/cli.js capability snapshot --check`、`node scripts/project-query-impact.js \| cmp - elpis.impact.json`、`npm run verify:project.query` | 复核 matched，原快照字节一致，业务验证 18 通过 |
| 从干净副本 `npm pack --offline`，空项目 `npm install --offline --omit=dev --ignore-scripts --no-audit --no-fund ./fsiaonma-elpis-2.2.0.tgz` | `npm ls --depth=0` 只有一个直接依赖。确认非符号链接，消费端锁文件不含其他 Elpis 工程。真实 bin、根入口和 Nest 入口均可工作 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，站点 38 页，无生成文件差异 |

**独立消费端实验**　在隔离安装中创建库存查询应用。新增 Vue 调用方后从 `matched` 变为 `stale`，重建后从一条变为两条引用并恢复 `matched`。删除规则引文后拒绝生成，返回 `INVALID_CITATION`。用合成运行记录验证 Observe 能定位版本，Eval 从未审的 `not-reviewed` 到模拟审核后的 `fixed`。无需联网加载其他项目或启动平台。

**成本和限制**　每个选择取证的能力需要指定源码目录。需要知识位置时另提供公开标题、类别和唯一原文。示例将既有 3 条定位条件移到原声明，无新增清单。工具只分析限定范围内受支持的直接语法引用，不能证明间接依赖、别名、动态装配、生产授权或业务通过。未迁移旧平台管理界面，未实测 Windows、真实用户评审或生产部署。V3-06 仍为后续阶段。

## V3-06 验收记录 · 2026-12-28

**本地验收通过。** `v3.0.0` 基线 `5f839a2`，规格、方案与施工单 `25e108d`，实现、测试及文档 `d1f23a5`。[复验指南](v3-06.md) · [接入示例](../../docs/ai/sandbox.md) · [任务登记](../../app/ai/sandbox/registry.ts) · [本机执行](../../app/ai/sandbox/docker.ts) · [实机检查](../../scripts/verify-sandbox.js)。

**交付范围**　五项 Harness 能力均在 Elpis 内提供。Sandbox 新增显式调用的 `createSandbox`，复用 2.2 的 `runInSandbox`、独立执行 ID、执行与清理时限。服务端登记后，每次先校验身份和引用，再将授权得到的单份内容通过标准输入交给容器。调用者不能覆盖命令或预算。输出与回执分开，无法确认清理时扣留输出。既有自定义适配器、HTTP、SSE、Trace 和 Job 协议保持兼容。主包版本仍为 2.2.0，依赖和锁文件未变。未合并、发布、推送或修改其他仓库。

### 失败与修正

- 旧构建上首次新增的 8 项回归全部失败，缺少公开入口。首轮实现后连同原 19 项共 27 项通过。又补 3 项，复现伪造字节长度和创建响应丢失时误报已清理。改为有界复制后按实际长度判定。创建响应丢失后只按本次标签找回，查不到明确 ID 时标为 `unconfirmed`。运行中取消也会等待独立清理。最终两组共 30 项通过。
- 首次实机预检使用错误的 Docker 模板字段名，修正为 `CPUCfsPeriod` 和 `CPUCfsQuota`。实机还发现引擎默认配置下 `Seccomp: 0`。先复现缺少显式选项、引擎不支持过滤仍能执行的反例，再显式指定内置过滤并检查引擎能力。实机复测读取到 `Seccomp: 2`。资源不足或 Docker 缺失均不改走宿主执行。
- 首次临时消费端安装在 npm 缓存创建临时目录时遇到 `EPERM`。允许访问缓存后原命令离线通过，未修改缓存所有权或权限。已有构建依赖对 Node 版本的提示、旧依赖弃用警告及前端模块类型警告保留。

### 验证结果

macOS arm64，Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。各组有重叠，最终回归均 0 失败、0 跳过。锁内部分 Angular 构建依赖要求同系列 Node 至少 22.22.3。

| 命令 | 结果 |
| --- | --- |
| `npm run build`、`npm test` | 基线 272 项通过，最终工作区 284 项通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js' 'test/capability/*.test.js' test/job/job.test.js test/release/package.test.js` | 229 项通过，含真实 LangGraph Skill 编排、并发、拒绝、取消、双重失败、归档导入与类型检查。容器由命令替身模拟 |
| `git archive d1f23a5` 后独立运行 `npm ci --offline --ignore-scripts --no-audit --no-fund`、`npm run build`、`npm test` | 仅一个工程，284 项通过。归档消费端编译文档中的新示例，旧 2.2 接口、真实 HTTP、SSE、Job、CommonJS、ESM 和 TypeScript 回归通过 |
| `node dist/cli.js capability snapshot --check`、`node scripts/project-query-impact.js \| cmp - elpis.impact.json` | 状态 `matched`，原快照字节一致 |
| `npm run lint`、`npm run docs:build`、`node --check`、`git diff --check` | 通过。站点 38 页，干净副本生成的 bundle 和入口与提交一致 |
| 干净副本 `npm pack --offline`，空项目 `npm install --offline --omit=dev --ignore-scripts --no-audit --no-fund ./fsiaonma-elpis-2.2.0.tgz`、`npm ls --depth=0` | 唯一直接依赖为 Elpis，非符号链接。锁文件没有其他 Elpis 项目，根和 Nest 入口导出同一实现 |

### 真实隔离单列验收

本机 Docker 27.3.1、Linux、cgroup v2。使用本地已缓存通用 Node 镜像 `sha256:fb3e59925bd0d9a0bf78a4c0c387e1753275e94646c4ff650080dfe5cb3574da`。仓库与干净导出运行 `npm run verify:sandbox`，空项目用安装包运行 `node verify-sandbox.js`。三处同一组 5 项全部通过，未拉取镜像。另在空项目执行从接入文档提取并转译的示例，访客被拒，样本所有者得到 `{ over200: 1 }`，两个回执关联同一运行。

- 无权访问未创建容器。正常执行统计 6 条样本，严格超过 200 ms 的有 1 条。进程退出 7、标准输出超限、超时分别保留失败原因。无失败输出。已创建的容器全部确认回收，按各自标签复查无残留。
- 容器内实测 UID/GID 65534、无有效 capabilities、禁止提权、seccomp 已启用。无非回环网络接口、Docker 套接字和宿主标记，根文件系统只读。内存 134217728 字节、额外交换 0、进程上限 32、CPU 每 100000 微秒配额 24691 微秒。实测范围为配置和上述受控场景，未模拟全部引擎故障。

**成本与风险**　每项需维护固定操作、镜像 ID 和程序、五项预算与授权读取器。业务侧保存回执和校验输出。真实执行需要可信本机 Docker 和本地镜像。CPU 调度配额不提供精确累计耗时。授权读取器仍在应用内运行。引擎失联或宿主崩溃可能需要运维回收。未验证生产多租户、敌对代码、Windows 或跨模型收益。V3-07 尚未开始。

## V3-06A 验收记录 · 2026-12-28

**本地验收通过。** `v3.0.0` 基线 `bbb17a8`，施工单 `2170e60`，既有测试时序修正 `e8cf84f`，迁移、回归与文档 `f2dfb6b`。[复验步骤](v3-06a.md) · [目录说明](../../docs/guide/structure.md)。

七个文件迁入 [能力目录](../../app/capability/)。CLI、公开导出、AI 注册查询、Skill 类型分别引用具体模块。原 AI 适配器留在原处。对照 11 份源码及其 JS、类型声明，归一化模块路径、编译器生成的引用变量名和 source map 文件名后，33 份内容一致。无需新配置、额外声明或入口转发。

### 失败与修正

- 旧产物上两项新增回归均失败，缺少编译子目录和归档新路径。迁移后两项均通过。更新文档前，帮助、列表、查询、引用核对、影响分析、快照和公开导出与基线逐字节一致。
- [V3-02](v3-02.md) 的实现链接属于示例证据。修正链接后 `capability snapshot --check` 按预期返回 `stale`、退出 3。独立核对 CLI 和程序接口候选，只有 `project.query` 的摘要值改变。引用关系、标题和行号均一致。更新示例后复核为 `matched`。
- 首轮专项 230 通过、1 失败。旧版 Sandbox 替身未等到创建便取消预检，却期望容器已回收。独立导出 `bbb17a8` 复现。再给预检注入 1.5 秒延迟，取消时只记录到 `info`。改为等待替身进入目标阶段后取消，创建响应在取消后才放行。相同延迟下创建与启动两项通过。保留原回收断言和时限，未改 Sandbox 运行代码。

### 最终验证

macOS arm64、Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。各组有重叠，最终均 0 失败、0 跳过。

| 验证 | 结果 |
| --- | --- |
| `npm run build`、`npm test` | 基线 284 通过，工作区 286 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js' 'test/capability/*.test.js' test/job/job.test.js test/release/package.test.js`、`npm run verify:project.query` | 231、18 通过，覆盖真实注册、授权、HTTP、SSE、Job、归档、CommonJS、ESM 和 TypeScript |
| `git archive f2dfb6b`，独立执行 `npm ci --offline --ignore-scripts --no-audit --no-fund`、构建及全量测试 | 286 通过。CLI 结果及导出与工作区一致 |
| 干净副本 `npm pack --offline`，空项目 `npm install --offline --omit=dev --ignore-scripts --no-audit --no-fund ./fsiaonma-elpis-2.2.0.tgz` | Elpis 为唯一直接依赖，非链接。根和 Nest 入口分别 35、32 个运行时导出，名称和类型与基线一致。库存示例拒绝时零读取，获准时读取一次。新增导入后实际 bin 检测到过期，重建从一条变为两条并恢复匹配 |
| `npm run lint`、`npm run docs:build`、`git diff --check` | 通过，38 页站点生成物与独立副本一致 |

**边界**　包版本、依赖、锁文件和公开契约未变。使用未公开内部深路径的代码需改用公开入口。保留既有 Node 版本、依赖弃用和模块类型警告。本轮仅验证 Sandbox 替身与取消时序，未重跑真实容器或外部项目。未合并、推送、发布或修改其他仓库。V3-07 待开始。

## V3-07 工程复验 · 2026-12-28

**工程验收完成，产品价值持续验证。** 分支 `v3.0.0`，起点 `5b7428f`。先在 `c276f7b` 固定 SDD 与判据，`82c75e4` 修复声明文件解析并补回归，`5a0a434` 加入显式实验及独立判据。见[复验步骤与适用范围](v3-07.md)、[干净归档数据](v3-07-results.json)和[试用与选型表](v3-07-study.md)。

### 失败、修正与重试

- 在实现前先运行判据测试，缺少检查模块时失败。补充两个 ID 不同却指向同一补丁的反例后再次复现漏检，现已同时核实两个版本、ID 和最早出现时间。
- 初次试跑 3 组通过，5 组失败。Resume Studio 的 Trace 尚未落盘，改为限时等待同一 runId 的最终记录。Radar 初版故障注入点选在链接归一化之后，改到归一化入口，分别确认漏合并和误合并只能触发对应断言。保留最初的业务预期。
- Radar 还暴露了原有的 RepoMap 兼容问题。`lib/cognition/index.d.mts` 的合法声明被判为 `ANALYSIS_SOURCE_ERROR`。最小回归在旧构建上失败，修复限定在 .d.ts、.d.cts、.d.mts，保留直接依赖。损坏声明和普通源码仍拒绝。单项目取证 8 项通过。
- 定位时有一份副本重新安装了锁定版，核对归档完整性后弃用。正式执行逐次检查安装版本与完整性，锁定包和候选包相同时直接失败。实测编排、权限、Trace 与去重只适用于所选业务路径和合成输入。

### 验证结果

macOS arm64、Node 22.22.0、npm 10.9.4。最终运行各组有重叠，计数不累加。

| 命令或检查 | 结果 |
| --- | --- |
| `npm run build`、`npm test` | 基线 286 项，变更后 292 项通过，0 失败，0 跳过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/validation/*.test.js' 'test/capability/*.test.js' 'test/compat/*.test.js' test/release/package.test.js`、`npm run verify:project.query` | 89、18 项通过，含负例、真实 HTTP、注册、CLI 和归档消费 |
| `git archive 5a0a434`，无同级应用的临时目录内 `npm ci --offline --ignore-scripts --no-audit --no-fund`、构建与全量回归 | 292 项通过，0 失败，0 跳过 |
| `npm run --silent verify:v3-07 -- /path/to/elpis-demo /path/to/elpis-radar` | 工作区和干净副本均 4 次构建、8 组通过。除耗时外，两次报告所有字段一致。两种版本的 Resume Studio 各产出 5 个模板，固定提交缺少测试脚本。Radar 各 122 项全部通过，4 组恢复源码后各通过 8 项排序测试 |
| `npm run lint`、`npm run docs:build`、`node dist/cli.js capability snapshot --check`、`node scripts/project-query-impact.js \| cmp - elpis.impact.json`、`git diff --check` | 通过，生成 38 页，快照匹配且重建结果逐字节相同 |

**边界**　两个项目均只读导出固定提交，前后 HEAD 及 Git 状态清单摘要一致。Resume Studio 原有 33 项工作区变动不纳入实验。保留既有 Node 版本与依赖弃用警告，未改包版本、依赖或锁文件。未重跑真实 Docker、线上模型、生产认证或全站浏览器流程。无合并、推送、发布或其他仓库改动。

**仍需验证**　没有不同模型独立完成任务的用量、人工接管及收益数据。尚未收到独立开发者在下一项真实任务中有选择权时的实际决定、理由与脱敏依据。保留采用、放弃和待定结果，工程通过不代填选择。原记录 `8724c77` 将等待选型列为前置条件。按用户 2026-12-28 的决定，以上两项转为持续验证，解除对发布准备的阻塞。

## V3-08 本地发布准备 · 2026-12-28

**本地候选版验收完成，保留实机复验缺口。** 从 `v3.0.0@8724c77` 开始。SDD 与 V3-07 状态调整 `2c672a8`，实现和发布资料 `a04f3a0`。见[复验、完整性、风险与回退](v3-08.md)和[候选包业务报告](v3-08-results.json)。正式版本未发布。未合并、推送、部署或修改其他项目。

- 先在旧包上复现 4 项失败，覆盖版本、轻量入口、示例和归档指南。复验工具未实现时错误参数回归失败。首版样例在 Trace 写入前清理目录，新增失败用例后改为等待同一 runId 最终落盘。窄屏安装命令曾多出 26 像素，调整后复测三种宽度通过。
- macOS arm64、Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。先 `npm run build`。基线 `npm test` 292 项。增加基准数据一致性检查之前 297 项。最终工作区与 `git archive a04f3a0` 离线安装后各 298 项，0 失败、0 跳过。
- `_ENV=local ./node_modules/.bin/mocha 'test/release/*.test.js' 'test/capability/*.test.js' 'test/compat/*.test.js' 'test/validation/*.test.js'` 100 项通过。`npm run verify:project.query` 18 项通过。各组有重叠。`npm run lint`、`npm run docs:build`、`node --check docs/app.js`、`git diff --check`、`capability snapshot --check` 及重建快照逐字节比较通过。
- `npm pack --offline`、`npm run verify:release -- <本地归档>`、`npm run --silent verify:v3-07 -- <两份固定样本目录>` 通过。npm 安装、续写与回退使用同一归档。真实 Docker 镜像预检超时，另测失联时的权限拒绝和超时回执通过。五项容器复验未执行，正式发布前另核引擎和既有依赖警告。
- 研发任务板 V3-01 至 V3-08 的本地交付工作结束。后续独立开发者选型、不同模型增益和正式发布各自决策。

## V3-09 生产依赖与实机复验 · 2026-12-28

依据 [规格](spec.md)、[方案](plan.md) 和本任务板。实现 `7982165`，见[复验记录](v3-09.md)与[审计和应用对照数据](v3-09-results.json)。

- 旧版依赖检查与只换 Axios 的查询编码反例均已复现。更新生产依赖并保留旧请求契约。锁文件标记包 46 → 17，独立安装 35 → 18，两处 critical 均归零。Knex、LangChain 和 Zod 等仍需单独评估，正式发布暂缓。
- Node 22 工作区、干净副本和 Node 24 严格安装后的完整环境各 303 项通过。保留 Node 24 首轮缺少同目录 npm 的两项失败和修正记录。原 RC0 校验不变，修订归档另存。浏览器、三轮各五项 Docker 实机、升级回退和两应用八组对照通过。
- V3-10 至 V3-16 保持待开始。V3-07 产品价值持续验证。没有合并、推送、发布或其他仓库修改。

## V3-10 业务验收可靠性 · 2026-12-28

依据 [规格](spec.md)、[方案](plan.md) 和本任务板。施工单 `b730d65`，实现 `dde26ea`，见[复验记录](v3-10.md)与[新旧归档对照](v3-10-results.json)。

- 以 `rule.business` 绑定经审核的目标、调用身份范围和精确回答。通过 `executions` 核实授权后实际访问，不采信模型参数推测。缺记录、重复取数、委派冲突或版本不可比时不下修复结论。保留旧审核标识和旧断言。
- 13 组合成对照中，旧模式的报告逐项一致。严格模式拦下 8 个原判为修复的反例。回归覆盖实际调度和文件 Trace。记录了新增测试先失败、可变记录与类型修正、端口和缓存限制的处理。
- Node 22 工作区、Node 24 干净副本各 313 通过，0 失败、0 跳过。专项 110 项、旧业务 18 项、独立安装规则检查 8 项通过，站点与归档校验、升级回退通过。未改版本或依赖，未发布、推送或合并。V3-11 至 V3-16 待开始。

## V3-11 注册和绑定一致性 · 2026-12-28

依据 [规格](spec.md)、[方案](plan.md) 和本任务板。施工单 `c790b00`，实现 `1f9571b`，见[复验记录](v3-11.md)与[新旧归档对照](v3-11-results.json)。

- 保留原名称注册和同名包装用法，按实例定位重复 Agent、Skill、Tool。可选预期部署版本核实名称归属、ID、实现与版本。登记后改名、未初始化、缺失、无标记、非法、冲突和错版均不能报匹配。历史执行只读分派时的标记。
- 5 组两版归档对照中，旧查询完全一致。LangChain 同名定义由两份变为一份，实际仍只执行 Skill。旧构建反例、注册回调类型和测试修正均已记录。
- Node 22 工作区、Node 24 干净副本各 322 通过，0 失败、0 跳过。专项 148 项、项目摘要 18 项、站点、快照、独立安装、归档对照与升级回退通过。未发布、推送或合并。V3-12 至 V3-16 待开始。
