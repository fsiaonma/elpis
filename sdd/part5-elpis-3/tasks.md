# Part 5 · Elpis 3.0 · 实施与验收

[产品决策](product.md) · [规格](spec.md) · [方案](plan.md) · [任务板](tasks.md) · [后续会话](start.md)

## 任务板

一次只执行用户指定的编号。Part 4 的 T01–T07 和五项目联动专项各自保留历史结论。

| 编号 | 状态 | 范围 | 完成证据 |
| --- | --- | --- | --- |
| V3-01 | [已完成](v3-01.md) | 最小只读能力查询 | 2.2 基线、可回放 JSON、真实绑定与缺失反例、兼容性回归 |
| V3-02 | [已完成](v3-02.md) | 同一能力供传统入口和业务 Agent 使用 | 两条路径复用实现和权限，公开字段一致，拒绝与错误路径可回归 |
| V3-03 | 待开始 | 面向 AI 的正式查询与验证接口 | 全新会话用 CLI 找到规则、证据和验证方式。按需补 MCP 与 Skills，接口遵循相同权限 |
| V3-04 | 待开始 | RepoMap 与 Context | 一次跨模块改动可返回受影响关系、历史依据、相关验收用例和不确定项 |
| V3-05 | 待开始 | Observe 与 Eval | 复现真实失败、审核候选用例，修复前后按同一标准核验，保留失败反例 |
| V3-06 | 待开始 | Sandbox 与受控调用 | 登记任务、输入授权、资源限制、回执和清理可验证，真实隔离单列验收 |
| V3-07 | 待开始 | 真实项目及独立开发者验证 | 先用 Resume Studio，再选 AI Radar 或 Lens，保留传统应用对照，输出可复现实验和自主选型记录 |
| V3-08 | 待开始 | 发布准备 | 迁移指南、兼容性清单、按需安装、公开示例、基准报告和回退路径。发布及旧仓库归档另行决定 |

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

## 工程验收与保护

- 使用 npm 和仓库锁文件。测试读取 dist，先 npm run build，再跑针对性用例和 npm test。TypeScript 变化后重新构建。检查 test/controller/project.test.js 对同级 elpis-demo/dist/modules 的影响，在隔离副本或独立测试环境运行有写入风险的测试。
- 每项结束记录分支和提交、改动、命令、通过 / 失败 / 跳过、基线问题及风险。未跑、模拟、实机和生产结果分别写明。任何自动修复不得改低独立验收标准。
- 仅在 elpis 仓库内实施。不要覆盖用户改动、改同级仓库、提交凭据、推送远端或发布 npm。若尚无目标仓库写权限，先完成可行的只读检查，再报告实际权限缺口。

## V3-01 验收记录 · 2026-12-27

**本地验收通过。** 从 `main@af9d26a` 创建独立工作树和 `v3.0.0`。SDD 起始提交 `2365ba2`，实现与测试 `f50ae7a`。合入范围为本轮 Part 5、SDD 索引增量、查询实现和回归。保留原工作区的 Part 4 记录及未提交状态。版本仍为 2.2.0，未改依赖、配置、鉴权、HTTP、SSE、Trace、同级仓库，未发布或推送。

- [x] [回放基线和七项验收矩阵](v3-01.md)覆盖传统能力、真实注册、改名缺失、未知、重复与未知 ID、敏感字段和零业务执行。旧应用兼容性由原有回归及归档消费端另验。
- [x] [Core](../../app/capability.ts) 校验 ID 和公开字段。[Nest 适配](../../app/ai/capability-bindings.ts) 分别读取已有扫描器，保留独立的来源和缺口。无新执行入口。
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
