# Part4 tasks · 任务板

> implement 开头固定 [spec.md](spec.md)、[plan.md](plan.md)、[tasks.md](tasks.md) 和当前任务编号。一次只执行指定施工单，完成后更新状态及验证记录。

| 任务 | 优先级 | 状态 | 完成标准 |
|------|--------|------|----------|
| T01 Trace 计时 | P0 | 已完成 | 真实执行区间可复现、可回归，返回值、Trace 与事件一致 |
| T02 Eval 精确断言 | P0 | 已完成 | 保持旧断言行为，严格断言区分提及、调用与成功 |
| T03 Guardrails 运行约束 | P0 | 已完成 | 一项新增执行前策略可拒绝操作且原因可查 |
| T04 可选模块与替换 | P0 | 已完成 | 一个模块在 Server / Job 下可按需启用或替换，旧配置不变 |
| T05 Feedback 联动 | P1 | 已完成 | 失败记录可脱敏、去重并经确认进入回归集 |
| T06 Sandbox 接口 | P2 | 已完成 | 有真实需求后验证可选适配器契约 |
| T07 多项目升级兼容性 | P1 | 已完成 | 最终候选包同轮隔离复验 11/11 通过，原业务工作树核对一致 |

## 施工单

### T01 · Trace 计时

先复现普通步骤耗时失真，补失败测试，修复计时，运行构建和回归测试。覆盖 run 和 streamRun、模型计划、Skill、Tool、并发调用及已有委派计时。用可控延迟验证至少一项真实执行区间，检查步骤记录和流式事件的计时一致性。异常、取消和已有 Trace 测试不能回归。输出修改前后对比。本轮不改 Eval 和其他模块架构。

### T02 · Eval 精确断言

复现仅 plan 提到工具名称就满足宽松匹配的情况。保留既有 stepsContain 的兼容语义，新增或复用明确验证实际执行的严格断言。覆盖同名文本、仅计划、实际成功、执行失败及子 Agent 嵌套，文档明确区分调用过与成功完成。

### T03 · Guardrails 运行约束

梳理现有输入检查、Agent 的 Skill 与 Tool 声明、循环及委派限制。选定一个现有机制覆盖不到的执行前策略，先补用例再实施，兼容原配置，验证被拒绝的操作没有执行且可查原因。预算限制和人工审批单独列待办。

### T04 · 可选模块与替换

核对模块注册、运行时调用、存储初始化三者的区别。选一个模块验证按需启用或 Provider 替换，覆盖 Server 与 Job，默认行为不变。避免一次性重写依赖注入架构。

### T05 · Feedback 联动

以 runId 关联反馈，明确反馈来源、纠错内容、状态及数据脱敏。用一个失败样例验证从 Trace 到候选评测用例的转换与去重。人工确认后才纳入正式回归集。跨仓库实现单独安排。

### T06 · Sandbox 接口

有明确的隔离执行场景后再启动。先定义可选执行契约、超时取消、资源限制和清理行为。用测试适配器验证契约，未经真实隔离验证不得宣称已实现安全沙箱。

### T07 · 多项目升级兼容性

按 [spec.md](spec.md) 和 [plan.md](plan.md) 在框架仓库实现批量验证，业务目录只读。首轮覆盖 ai-radar 及 elpis-careermap、context、demo、eval、fitroom、lens、playlab、rag、repomap、wayplay。实际执行和缺失覆盖分别记录。

- [x] 固定项目发现、隔离复制、脚本选择及报告规则的回归测试。
- [x] 实现归档试装、入口和 Job 检查、业务构建及离线测试。
- [x] 首轮逐项目验证，处理失败、复核原目录和构建结果。
- [x] 更新用法和验收记录，完成框架全量回归。

## T01 / T02 审查修复（已完成）

- [x] 修复两级委派时返回结果和根 Trace 的层级差异，核对严格断言及用量。
- [x] 修复子运行失败、取消后的委派终态和子 Trace 收尾。

**复现与修复**　原有 130 项测试通过，但新增的 4 项回归在修改前均失败。A → B → C 时，返回结果把 C 与 B 并列，根 Trace 缺失 C，导致同一次调用的 `stepsSucceeded` 结论不同。子规划抛错或取消后，委派停在 `running`，子 Trace 未释放。两处问题在 Part4 之前的版本中也可复现。现由编排器逐层记录直接委派，保留流式起始快照，复用运行错误处理并统一记录结束时间及终态。不改变 Eval 规则和父运行处理工具错误的方式。

**验证**　`npm run build` 后运行 `_ENV=local ./node_modules/.bin/mocha test/ai/delegation-trace.test.js test/ai/trace-timing.test.js test/ai/eval.test.js test/ai/trace.test.js test/ai/run-context.test.js`，37 项通过。隔离副本中的 `npm test` 共 134 项通过，0 失败、0 跳过。副本的 app、dist、test 与工作区一致，避免操作同级 elpis-demo。`npm run docs:build`、`npm run lint`、`git diff --check` 通过。

**范围**　脚本规划器配合真实 TraceService 和 FileTraceStore，验证普通与流式结果、文件回读、用量、失败及取消收尾。未调用外部模型或第三方 Store。只修复新运行，历史 Trace 缺失的子步骤未回填。

## T03 审查修复（已完成）

- [x] 验证真实 LangChain 解析、混合调用与缺失 ID 的回填，修复非法参数丢失。
- [x] 验证相同输入多次检查，消除正则匹配游标对后续调用的影响。

**复现与修复**　原有 10 项 Guardrail 用例通过。补入 6 项后旧产物 11 通过、5 失败。LangChain 拆出的非法 JSON 在规划器丢失，单独调用会提前结束，混合批次会少一条回填。开启校验时从原始批次恢复顺序，沿用执行节点逐项校验。LangChain 和自定义模型省略调用 ID 时由规划器统一生成。修复输入检查中带 `g` 或 `y` 的正则跨请求复用匹配位置的问题。

**验证**　`npm run build`、`_ENV=local ./node_modules/.bin/mocha test/ai/guardrail.test.js`（16 通过）、`_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'`（94 通过）和隔离副本 `npm test`（134 → 140 通过，0 失败、0 跳过）通过。`npm run docs:build`、`npm run lint`、`git diff --check` 通过。

**范围**　模型传输使用本地响应，未连接外部模型。仅含非法调用时当前 LangChain 依赖会输出升级提示。若上游只提供拆分后的列表且未保留完整原始批次，无法还原交错顺序，按合法列表、非法列表依次处理，按 ID 关联回填。

## T04 审查修复（已完成）

- [x] 加载记忆和构造上下文异常时收尾 Trace，检查保存异常的现有行为。
- [x] 拒绝与请求线程不一致的检查点，验证 Server 与 Job 不会将新消息写入其他会话。

**复现与修复**　原有 7 项用例通过。新增 6 项后旧产物 9 通过、4 失败。普通和流式运行读取失败后均残留 1 条活跃记录，未写出 Trace。存储返回错误线程时，模型读取了其他线程的历史并向该线程写入。现由 CheckpointService 校对线程 ID，编排器将加载与上下文构造纳入已有的异常收尾。保存失败仍向调用方抛错，并保留已生成的模型输出。

**验证**　`npm run build`、`_ENV=local ./node_modules/.bin/mocha test/ai/memory-store.test.js`（13 通过）、`_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'`（100 通过）、隔离副本 `npm test`（140 → 146 通过，0 失败、0 跳过）、`npm run docs:build`、`npm run lint`、`git diff --check` 通过。副本的 app、dist、test 与工作区一致。对比本轮审查前的 Nest 公开入口和 AI 契约类型声明，内容一致。

**范围**　另在临时项目中给文件存储放入线程不匹配的检查点，直接调用 Nest 控制器。普通与 SSE 均返回原错误码 50000，原文件未改，2 份 Trace 均无其他线程的历史、无成功输出，活跃记录归零。未接入外部数据库或模型。已有错配数据需要存储维护方核对，框架不自动迁移或覆盖。

## T05 审查修复（已完成）

- [x] 核对脱敏输入副本和异步异常，保证失败时没有候选及未处理的拒绝。
- [x] 核对候选状态和来源，处理空记录并保留合法审核和冲突规则。

**复现与修复**　[反馈测试](../../test/ai/feedback.test.js) 原有 9 项通过，新增 6 项在旧构建上均失败。误传异步策略时，迟到的拒绝可使严格模式下的 Node 进程退出，带样本字段的 Promise 还能产生候选。共享内存视图允许修改原始输入。[反馈转换](../../app/ai/eval/feedback.ts) 现同步拒绝 Promise 并接收迟到的拒绝，在调用脱敏函数前检查副本中的共享内存，保留普通视图、Blob、集合及循环引用。导出时跳过空记录和状态或来源异常的候选，带候选 ID 的无效审核继续阻止导出。

**验证**　`npm run build`、`_ENV=local ./node_modules/.bin/mocha test/ai/feedback.test.js`（15 通过）、`_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'`（106 通过）、隔离副本 `npm test`（146 → 152 通过，0 失败、0 跳过）、`npm run docs:build`、`npm run lint`、`git diff --check` 均通过。Nest 入口和反馈类型声明与审查前一致。

**范围**　未连接 Observe 或 Eval 平台。应用负责脱敏内容，平台负责审核人鉴权和持久化。历史候选若缺少待审状态或来源，需核实后再导出。候选 ID 和回放断言未改动。

## T06 审查修复（已完成）

- [x] 修复事件循环延迟时的执行和清理超时判定，验证取消传播和双重失败。
- [x] 固定本次调用的适配器方法，阻止内部异常和中止原因附带的信息进入回填。

**复现与修复**　[Sandbox 测试](../../test/ai/sandbox.test.js) 原有 12 项通过，新增 7 项在旧构建上均失败。[调用逻辑](../../app/ai/sandbox/sandbox.ts) 现用单调时钟复核两个阶段的截止时间，避免定时器迟到时接纳超时结果。改用 Node 的 `addAbortListener` 接收取消，结束后移除监听。执行成功后在清理期间取消且清理失败时，保留取消与清理两个错误码。分派前一次性绑定适配器方法。初始化错误和适配器附加在中止原因上的内容不再进入对外错误。

**验证**　`npm run build`、`_ENV=local ./node_modules/.bin/mocha test/ai/sandbox.test.js`（19 通过）、`_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'`（113 通过）、隔离副本 `npm test`（152 → 159 通过，0 失败、0 跳过）、`npm run docs:build`、`node --check docs/app.js`、`npm run lint`、`git diff --check` 均通过。T05 和 T06 专项合跑 3 轮，每轮 34 通过。核对隔离副本 app、test、dist 与工作区一致。Nest 公开入口、AI 契约及 Sandbox 类型声明与审查前一致。

**联动验证**　临时 Nest 项目使用本地模型和测试适配器。Server 的 `streamRun` 超时，模型回填与文件 Trace 不含适配器附加的私有文本。用户、Observe、Eval 三条模拟反馈合并成一条候选，未审导出 0 条，模拟独立确认后导出 1 条。原回答断言失败，在 `jobStart` 中重放通过。两次执行 ID 不同且各清理一次，原始 Trace 文件逐字节一致。

**范围**　未连接外部隔离服务或处理真实简历。同步阻塞期间无法提前结束进程内等待，恢复后会拒绝超时结果。实际 CPU、内存、权限、远端终止与资源回收仍需外部环境验证。

## T01～T06 跨模块集成审查（已完成）

- [x] 根运行的委派、事件、Trace、Eval 和用量隔离。
- [x] 消费中止、取消、迭代上限与清理、记忆和 Trace 的一致性。
- [x] 同线程并发提交与写入失败后的记忆完整性。
- [x] 内置委派输入被拒绝时，校对 Guardrail、模型观察、文件 Trace 和 Eval。
- [x] Server 和 Job 间的 Guardrail、Sandbox、委派、反馈确认与评测回放。
- [x] 独立进程验证先加载 Nest 入口时的依赖注入和启动。

**复现与修复**　新增 [13 项运行边界测试](../../test/ai/harness-integration.test.js)和 [2 项 Nest 集成测试](../../test/ai/memory-store.test.js)。在旧产物上逐项复现了 14 项失败，连续流和并发流受加载顺序影响，另在各自的独立进程中复现。Server 到 Job 的反馈回放原本可用，补充回归覆盖。

- 连续、并发和 Skill 内新建的流曾把委派和事件写入其他根运行，导致用量和严格断言与文件 Trace 不一致。[编排器](../../app/ai/runtime/langgraph/langgraph-orchestrator.service.ts)将委派上下文限定在当前图的生产任务内，保留显式委派的父子关系。
- 消费者提前退出时曾遗留活跃 Trace。最后一次清理或交付回答时取消，仍可能写入成功会话。现在关闭流会通知当前图停止并等待收尾，[执行图](../../app/ai/runtime/langgraph/agent.graph.ts)和编排器在观察及返回结果前复核取消，保留实际步骤，停止交付剩余回答，不提交取消轮次。
- 同一线程交错完成时，旧快照会覆盖先提交的回答。[线程读写队列](../../app/ai/memory/internal/thread-turns.ts)仅串行化同一编排器、同一线程的存储操作，重叠提交后重新读取并按 `maxTurns` 截断。保存失败仍抛错，不阻塞后续操作。
- 内置委派输入被拒绝时，模型曾收到外层成功，Trace 缺少拦截步骤。[执行器](../../app/ai/tool/executor.service.ts)将内置 `invoke_agent` 的 `GUARDRAIL_BLOCKED` 交给已有失败路径处理。保留业务工具的同形返回值和直接委派接口。
- 先加载 Nest 入口会因循环引用导致规划器和执行器无法注入工具注册表。[内置工具](../../app/ai/tool/builtin/invoke-agent.tool.ts)在执行时再加载编排器令牌。独立进程先导入 Nest 入口再启动 Job 已通过。

**联动验证**　使用真实 Nest 装配、本地模型和测试适配器，从 Server 的委派、拦截和沙箱失败生成文件 Trace。三种来源合并为一个候选，未审导出 0 条，模拟独立确认后导出 1 条。Job 回放通过，核对记忆隔离、用量、执行 ID、计时与清理，原 Trace 文件保持不变。

**验证**　`npm run build` 后运行 `_ENV=local ./node_modules/.bin/mocha test/ai/harness-integration.test.js test/ai/memory-store.test.js`，两种文件顺序各 28 通过。连续流和并发流分别在新进程中复测通过。`_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` 113 → 128 通过。隔离副本 `npm test` 159 → 174 通过，0 失败、0 跳过，已比对 app、test、dist 与工作区一致。`npm run docs:build`、`node --check docs/app.js`、`npm run lint`、`git diff --check` 通过。包根入口、Nest 入口的导出名及涉及的公开类型签名与本轮审查前一致。

**范围**　同线程并发保护限于单个编排器实例，跨实例或跨进程写入由共享存储协调。提前退出验证的是 `streamRun` 迭代器，未改变 HTTP 断连处理。未传取消信号时保留原 Skill 上下文，已开始的操作可能需要等到完成或超时。未接入外部模型、真实隔离环境、Observe 或 Eval 平台。

## T01～T06 发布前审查（已完成，未发布）

- [x] 检查干净目录打包、归档内容与本地文件排除规则。
- [x] 从真实归档验证公开 API、类型和运行时入口。
- [x] 校对 README、接入示例和文档站点产物。
- [x] 在隔离副本验证旧项目、旧配置与旧数据，完成构建和回归。

**复现与修复**　按顺序在[归档回归测试](../../test/release/package.test.js)复现，再分别修复并复测。版本保持 2.1.6，未发布 npm。

1. 干净目录打包缺少 `dist/main.js` 等产物，测试样本 `config/config.local.js`、`app/.env.local`、`app/public/dist/business.js` 被误收。[包配置](../../package.json)改用 `prepack` 构建并收窄文件范围。正常执行 `npm pack --offline` 得到 430 个文件，文件名与审查前已构建包一致，逐文件比对本轮工作区内容通过。禁用 npm 生命周期脚本时需要事先手动构建。
2. [根入口](../../index.js)仅有三个运行时导出，缺少类型声明中转出的 Nest 值，原生 ESM 具名导入 `serverStart` 也失败。保留三项启动函数并转出原 Nest 入口的 20 个值，注入令牌一致。旧式 TypeScript 路径解析找不到 `types/express`，补充 `typesVersions` 映射。[消费端](../../test/release/consumer.ts)以 CommonJS 和 NodeNext 两种方式验证。
3. 两份 README 共 8 处链接指向包外的文档、图片或设计资料，改为站点和源码仓库地址。快速开始示例在 TypeScript 6 报 TS5107，已同步配置、安装说明、Node 版本范围、Express 类型边界和实际扫描目录。示例模块与 Agent 编译通过，35 篇文档、76 处站内 Markdown 链接及导航与本地站点产物一致。
4. 在同级 demo 的临时源码副本使用解包后的 Elpis，保留业务 tsconfig、模块和前端入口。`npm run build:modules`、`npm run build:prod` 通过，生成 5 个页面模板。以本地模型及临时配置启动 Server，加载 6 个 Agent。未登录请求被拒绝，登录测试会话下的 HTTP 和 SSE 及后续 Job 共用旧格式记忆，最终 8 条消息。旧 Trace 缺失计时或耗时为零时可以查询和评测，原文件未变。

**验证**　Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。`npm run build`、`npm run docs:build`、`node --check docs/app.js`、`npm run lint`、`git diff --check` 通过。`_ENV=local ./node_modules/.bin/mocha test/release/package.test.js` 9 通过。隔离副本 `npm test` 174 → 183 通过，0 失败、0 跳过。已核对副本源码、构建、文档、测试与入口。

**范围**　复用锁文件安装的依赖，未在线安装、未部署文档，未测试 Node 20 或真实数据库、外部模型及 MCP。沿用项目 `skipLibCheck`，额外关闭时审查前后 NodeNext 严格检查均在 Knex 0.19.5 声明中报告 88 处错误。Node16 模式另有 Nest 12 的模块格式诊断。未升级依赖。demo 生产构建有超过 500 kB 的分包警告。

## T07 验证记录

**工具**　[使用说明](compat.md) · [命令入口](../../scripts/compat/index.js) · [项目发现与副本](../../scripts/compat/projects.js) · [试装及复测](../../scripts/compat/verify.js) · [入口与 Job](../../scripts/compat/smoke.js)。运行 `npm run compat` 只列清单，`-- --all` 或 `-- --project <目录名>` 才执行。每次打包一次，每个项目独立使用 npm 离线安装，验证版本、归档完整性、模块实际路径、入口和最小 Job。失败后用原锁文件在另一个副本对照。结果按项目增量写入本地 `outputs/compat/` 目录。

**复现与修复**

1. 原仓库缺少工具，[专项测试](../../test/compat/upgrade.test.js)先报模块不存在。补充验证同版本不同内容、旧链接、未提交文件、配置排除、安装钩子、超时、测试计数和失败对照。坏锁文件曾中断整个清单，现只让该项目失败，后续项目继续执行。
2. 首次 11 个项目中，demo 和 RAG 的 Vite 构建进程返回 0，生产模板却引用了已删除的 `custom-*.js` 和 `vendor-*.js`。在此前的 demo 构建副本及[双入口共享 CSS 测试](../../test/frontend/prod-template.test.js)复现。将[生产模板插件](../../app/vite/plugins/elpis-tpl-plugin.js)的 `generateBundle` 设为 `order: 'post'`，待 Vite 提取 CSS、移除占位 JS 后再收集资源。修复后保留样式且脚本存在，demo 5 个模板、RAG 1 个模板通过。开发服务器行为不变。
3. Context 和 RepoMap 的生产配置排除测试 TS，原测试命令分别仅执行 4 项和 0 项。工具发现缺失文件后仅在副本中补编 25 和 26 份测试源码，再执行项目原命令。已跟踪的 `fixtures/**/.env.example` 样本保留，真实环境文件仍排除。对照失败名称和 TS 诊断，不以失败总数相同判断通过。

**框架回归**　`npm run build`、`npm run docs:build`、`node --check docs/app.js`、`npm run lint`、`git diff --check` 通过。`_ENV=local ./node_modules/.bin/mocha "test/compat/**/*.js" "test/frontend/*.test.js" test/release/package.test.js` 41 通过。保护同级 demo 的隔离副本 `npm test` 183 → 195 通过，0 失败、0 跳过。新增 11 项工具回归和 1 项 Vite 回归。源码、产物、脚本、文档和测试与工作区一致。

### 首轮 11 个项目的最终复测 · 2026-12-22

macOS、Node 22.22.0、npm 10.9.4。工作区基于 `023a6ce`，版本保持 2.1.6。本地 `npm run compat -- --all` 使用同一份 430 文件的归档。11 个项目的试装、入口、最小 Job 及业务构建均通过，10 个前端项目共核对 20 个生产模板。综合 9 个通过，2 个有与原锁定版一致的失败，工具按设计返回 1。报告和日志保存在本地 `outputs/compat/2026-12-21T18-23-09-093Z-m1f2zq/`，不随包发布。

| 项目 | 原锁定 | 候选包业务测试或补充验证 |
| --- | --- | --- |
| ai-radar | 2.1.5 | 离线构建，99 通过 |
| elpis-careermap | 2.1.6 | test:world 通过 |
| elpis-context | 2.1.0 | 补编 25 份，132 处 TS 错误。194 通过、35 失败、2 跳过 |
| elpis-demo | 2.0.0 | 没有测试脚本。另在临时副本用同一包启动服务，6 个 Agent、登录拦截、HTTP、SSE、旧 Trace 查询及 Eval、Job 接续 8 条消息均通过，旧记录未变 |
| elpis-eval | 2.1.5 | 9 通过 |
| elpis-fitroom | 2.1.6 | test:fitroom 通过 |
| elpis-lens | 2.1.6 | 42 通过，包含本地 Chromium 与模拟策略的端到端测试 |
| elpis-playlab | file:../elpis | test:lab 通过 |
| elpis-rag | 2.1.5 | 2 通过，已复核模板脚本 |
| elpis-repomap | 2.1.0 | 补编 26 份，231 通过、2 失败、2 跳过。mcp:test 另 6 通过 |
| elpis-wayplay | 2.1.6 | test:engine 通过 |

Node 测试运行器报告 624 项，583 通过、37 失败、4 跳过。四个业务断言脚本仅按退出码核对，未折算为用例。两组跳过均为 Windows 元数据文件测试。逐项比较 2.1.0 原锁文件对照，两项目失败名称、数量一致，Context 的测试编译诊断逐字一致。旧版没有 jobStart，基线只验证可用入口。已发现的差异如下。

- **Context** 的 `analysis.service.test.ts` 仍按旧报告字段和 `repomap.dataDir` 检查。另有 Git 演进分析器、Go 样本统计和报告版本等断言不一致。生产构建本身通过。
- **RepoMap** 的两项失败分别涉及 PDF 导出新增的子进程调用，以及静态导出页面脚本列表中的 dashboard 入口。

两项目均保留工作区未提交内容，基线指同一业务源码配原锁定依赖。没有修改业务代码、测试、锁文件或链接。前后对比 11 个仓库的 Git 状态、已跟踪与未忽略的工作区文件、Elpis 安装目录链接和 npm 隐藏锁文件，结果一致。未发布 npm、未升级业务依赖、未连接生产数据库或外部模型。相同失败项不证明全部业务路径兼容。

### Context 与 RepoMap 专项复验 · 2026-12-22

本轮获准修改这两个业务仓库，保留现有未提交改动。两边各自的 `sdd/part2-regression/` 记录了复现、判断、修复与验收。生产构建继续排除测试，各自的 `npm test` 现在独立编译到 `dist-test/`，无需 T07 补编译。

- **Context** 更新旧版配置、档案、Go 样本与版本断言。修复 Git 历史来源、推断失败隔离、证据限制和拒绝统计、取消及翻译并发。业务仓库原锁定依赖下构建通过，229 通过，0 失败，2 跳过。
- **RepoMap** 修复静态页的 Dashboard 脚本过滤，区分只调用 Git 的分析流程与显式 PDF 导出。原锁定依赖下构建通过，237 通过，0 失败，2 跳过，MCP 另 6 通过。另校验 11 份画廊报告和本地 Chrome 生成的测试 PDF。

从框架仓库执行 `npm run compat -- --project elpis-context --project elpis-repomap` 返回 0。候选包 2.1.6 与首轮归档的 SHA-512 相同。两个隔离副本试装、入口、最小 Job、构建、3 个前端模板和测试均通过，含 MCP 合计 472 通过、0 失败、4 条 Windows 专用用例跳过。报告位于本地 `outputs/compat/2026-12-21T18-47-42-938Z-dFmaAX/report.md`。其余 9 个项目沿用首轮记录。本轮未更改业务依赖或锁文件，未发布 npm，未接入真实模型。

## T01～T07 最终发布前审查（已完成，未发布）

- [x] 核对 npm 归档及本地文件排除规则。
- [x] 验证公开 API、历史导出和包外类型消费。
- [x] 校对双语说明、文档示例、站点与导航。
- [x] 用真实旧项目副本验证兼容性，完成框架构建及回归。
- [x] 用 T07 在同一轮隔离复验全部 11 个项目，复核原目录。

### 最终复核与修复 · 2026-12-22

基于 main 的 `023a6ce` 和未提交工作树。按[归档与消费端测试](../../test/release/package.test.js)、[文档回归](../../test/release/docs.test.js)逐项复现后修复。

1. **npm 包**　初始工作树打包未发现本地样本。临时副本放入嵌套的环境文件、配置、测试与 `__tests__` 后，归档错误收录源码及编译产物。收紧 `files` 与生产编译排除规则。修复前后均为 430 个文件，逐文件比对仅包清单和 `app/vite/prod.js` 内容改变。最终包 549571 字节，解包后 1130568 字节，143 处相对类型引用均能解析。
2. **公开 API**　单独构建 HEAD，用 TypeScript 检查器与 Node 对照包外消费端。根入口声明 46 → 67，Nest 入口 40 → 61，原导出名均保留。原公开声明只有 `AssertSpec` 新增两项可选字段。运行时根入口 23 个值、Nest 入口 20 个值，名称与声明对应，注入令牌相同。回归固定 14 个旧 Nest 值，验证 CommonJS、原生 ESM、NodeNext 的 `.ts` 与 `.mts`、Express 类型扩展。
3. **文档**　Eval 示例首次写报告因目录不存在报错，失败或无断言时却返回成功。现在自动创建目录并正确报告失败。MockProvider 示例原先选择未配置的 qwen，改为 mock 后，两份 README 的 Job 和 Agent 能离线运行。修正 HTTP 和 SSE 样例中不可解析的省略号，核对流式事件和终态，补充计时和旧记录说明。35 篇文档、76 个站内链接、5 个本地图片引用、12 个 JSON 示例、92 处包导入名称和导航均通过核验。
4. **旧项目**　用缺失依赖的旧式构建入口复现 Vite 已报错而进程退出码为 0。[生产构建](../../app/vite/prod.js)保留同步调用方式和返回类型，失败时输出至标准错误并设置退出码 1。独立 demo 副本离线试装归档，构建 5 个模板。使用本地模型和临时配置启动 Server，6 个 Agent、登录拦截、HTTP、SSE、历史 Trace 查询与 Eval 通过，Job 续写后共 8 条消息，旧 Trace 未改写。

**框架验证**　macOS、Node 22.22.0、npm 10.9.4、TypeScript 6.0.3。`npm run build`、`npm run docs:build`、`node --check docs/app.js`、`node --check docs/docs.bundle.js`、`npm run lint`、`git diff --check` 通过。`_ENV=local ./node_modules/.bin/mocha 'test/release/*.test.js' 'test/compat/*.test.js' 'test/frontend/*.test.js'` 49 通过。隔离副本 `npm test` 从 195 增至 203 通过，0 失败、0 跳过。专项与全量含重复用例。框架全量测试使用 demo 的 model 副本与空业务配置。

### 最终全量隔离复验 · 2026-12-22

`npm run compat -- --all` 退出码 0。11 个项目全部在本轮完成离线试装、入口与最小 Job 检查和业务构建。10 个前端项目核对 20 个模板。所有项目使用同一份 2.1.6 候选归档，SHA-512 与最终包外核验及旧 demo 实测一致。完整标识、逐项结果与耗时保存在本地 `outputs/compat/2026-12-22T02-20-11-050Z-DK0SFH/report.md` 和同目录的 `report.json`。

| 项目 | 通过情况 |
| --- | --- |
| ai-radar | 99 通过 |
| elpis-careermap | test:world 通过 |
| elpis-context | 229 通过、2 跳过 |
| elpis-demo | 无测试脚本，另做旧项目运行验证，见上文 |
| elpis-eval | 9 通过 |
| elpis-fitroom | test:fitroom 通过 |
| elpis-lens | 42 通过 |
| elpis-playlab | test:lab 通过 |
| elpis-rag | 2 通过 |
| elpis-repomap | 237 通过、2 跳过，mcp:test 另 6 通过 |
| elpis-wayplay | test:engine 通过 |

Node 运行器报告 628 条，624 通过、0 失败、4 跳过。Context、RepoMap 各跳过 2 条 Windows 文件互斥与共享冲突重试测试。4 个独立业务脚本按退出码核对，不折算用例数。全量执行前后比对 11 个项目的 Git 状态、已跟踪和未忽略文件内容、Elpis 链接及 npm 隐藏锁文件，均一致。

**范围与保留项**　沿用项目 `skipLibCheck` 配置，未复测关闭此项时的第三方声明问题。未覆盖 Node 20、Windows、生产数据库、外部模型或真实隔离服务。框架测试沿用已有前端 ESM 文件模块类型提示，demo 仍有超过 500 kB 的分包警告。版本未变，本次以归档完整性区分同版本包，不代表已发布的同版本内容。未修改业务仓库，未发布 npm 或推送远端。

## 2.2.0 正式版本发布准备（已完成，官网已上线，npm 未发布）

按 [spec](spec.md)、[plan](plan.md) 和[任务板](tasks.md) 执行本轮发布准备，延续 T01～T07 的验收记录。

- [x] 更新清单及锁文件的根版本，核对依赖树。
- [x] 整理 CHANGELOG、升级指南、双语入口，更新官网并预览。
- [x] 检查实际 2.2.0 归档，完成框架构建、回归和旧版消费端验证。
- [x] T07 同轮全量复验 11 个项目，复核业务目录，记录发布边界。
- [x] 全部验证通过后仅推送官网内容至 main 并检查 GitHub Pages 上线结果。

### 2.2.0 本地验收

- 以 `v2.1.6` 至当前工作树为范围。清单及锁文件两处根版本升至 2.2.0，锁文件还原根版本后与原文件解析结果完全一致，1,081 条非根记录未变化。双语 README 链接到[更新日志](../../CHANGELOG.md)和[升级指南](../../docs/guide/upgrade-2.2.md)。指南区分发布前试装与发布后安装，包含存储切换、兼容检查和回退。
- 先补[官网](../../test/release/docs.test.js)和[归档](../../test/release/package.test.js)回归，复现两项缺失日志的失败。预览中另复现试装链接无法定位到本页章节，补测后修复。官网直接打包根日志，预览版本取自待发布标题。独立检出 `023a6ce`，保留其 2.1.6 清单，仅覆盖站点文件和日志。执行 `node docs/build.mjs` 后与本地官网逐文件一致，共 37 页。无头 Chromium 在 1440、390、320 像素宽度下通过首页、更新日志、升级指南、试装锚点和导航检查。使用本地 Markdown 解析器，未依赖外部字体与高亮服务。
- macOS、Node 22.22.0、npm 10.9.4。完成 `npm run build`、`npm run docs:build`、`node --check docs/app.js`、`node --check docs/docs.bundle.js`、`npm run lint`、`git diff --check`。`_ENV=local ./node_modules/.bin/mocha 'test/release/*.test.js' 'test/compat/*.test.js' 'test/frontend/*.test.js'` 52 通过，隔离副本 `npm test` 206 通过，均 0 失败、0 跳过，专项已计入全量。全量使用临时 demo 模型和空配置。
- `npm pack --offline` 生成本地 `outputs/releases/2.2.0/fsiaonma-elpis-2.2.0.tgz`，432 个文件，553,906 字节。解包核对入口、声明、日志、指南和排除项。归档回归覆盖 CommonJS、原生 ESM、TypeScript NodeNext 与旧 Job。在独立旧 demo 副本核对安装完整性，构建 5 个模板，用本地模型验证登录拦截、6 个 Agent、HTTP、SSE、Trace 和 Eval。Job 续写后共 8 条消息，旧 Trace 逐字节一致。

### 2.2.0 T07 全量隔离复验

`npm run compat -- --all` 退出码 0。11/11 项目离线试装 2.2.0、检查入口与最小 Job、业务构建通过，10 个前端项目共 20 个模板。各步骤合计约 185 秒。T07 归档与本地留存包、旧 demo 安装包的 SHA-512 一致。逐项报告与完整校验值在本地 `outputs/compat/2026-12-22T02-54-52-013Z-XKU7Fk/report.md` 和同目录的 `report.json`。

- Node 测试共 628 条，624 通过、0 失败、4 跳过。ai-radar 99、Context 229、Eval 9、Lens 42、RAG 2、RepoMap 237 及 MCP 6 通过。Context 和 RepoMap 各跳过 2 条 Windows 专用测试。
- Careermap、Fitroom、Playlab、Wayplay 的 `test:world`、`test:fitroom`、`test:lab`、`test:engine` 均通过，未折算为用例。Demo 无测试脚本，已单独验证旧项目运行流程。
- 复验前后 11 个项目的 Git 状态、已跟踪及未忽略文件内容、Elpis 链接和 npm 隐藏锁文件摘要一致。Demo、Playlab、Wayplay 的原本地链接会读到当前工作树的 2.2.0，未更改业务依赖。沿用项目编译配置，未验证 Node 20、Windows、生产数据库、外部模型或真实隔离服务。

### 2.2.0 官网上线 · 2026-12-22

验证通过后，按授权将 [85df371](https://github.com/fsiaonma/elpis/commit/85df37131c97e3c3f1788a93f14d961115f86794) 快进推送至 `main`。提交仅含 `docs/` 与根 `CHANGELOG.md` 共 22 个文件。[GitHub Pages 部署](https://github.com/fsiaonma/elpis/actions/runs/50958944130)完成，结果为 `success`。直接访问[官网](https://fsiaonma.github.io/elpis/)，首页、文档包、脚本及样式与独立预览逐字节一致。线上[更新日志](https://fsiaonma.github.io/elpis/#changelog.md)和[升级指南](https://fsiaonma.github.io/elpis/#guide/upgrade-2.2.md)属于 2.2.0 待发布文档。

官网单独上线时，框架源码、2.2.0 包清单与锁文件、双语 README、测试、验证工具及 SDD 留在本地工作树，远端包清单为 2.1.6。后续合入见下节。

## 2.2.0 发布前合入 main（核对通过，npm 未发布）

按 [spec](spec.md) 和 [plan](plan.md) 继续官网上线后的框架合入工作，保留 npm 待发布状态。

- [x] 对照远端、清单、锁文件与独立检出，复核提交边界。
- [x] 复验构建、文档、Lint、回归与归档完整性，核对 T07 依据。
- [x] 将框架、版本、测试、验证工具和 SDD 一并纳入本次 main 提交。

2026-12-22 以 `85df371` 为基线，仅叠加本次 50 个文件。原有包入口及运行、开发依赖不变。排除本地交接稿、报告、归档、业务配置和依赖目录。核对提交内 Markdown 的本地相对链接，均可解析。

- 独立检出执行 `npm ci --offline --include=dev --no-fund --no-audit`、`npm run build`、`npm run docs:build`、两份官网脚本的 `node --check`、`npm run lint` 和 `git diff --cached --check` 均通过。37 页文档重建无差异。使用临时 demo 模型和空配置，`npm test` 206 通过、0 失败、0 跳过。保留已有依赖弃用提示和前端模块类型警告。
- `npm pack --offline` 产物与本地留存包逐字节一致，SHA-512 与上节 T07 报告一致，核对 11 个项目均试装 2.2.0 并通过。本次沿用该轮业务验证结果，未重复执行 T07。平台覆盖限制同上。
- 本次为源码合入，版本号 2.2.0，更新日志及官网保留待发布状态。未创建版本标签，未发布 npm。正式发布时需将更新日志的待发布标记改为实际发布日期，重新构建并验证最终归档与官网。

## 2.2.0 正式发布（已完成，2026-12-22）

按 [spec](spec.md) 和 [plan](plan.md) 执行，起点为 `0693ae4`。

- [x] 核对 npm 版本、发布账号、main 和标签，更新发布日期和升级说明。
- [x] 独立构建、回归、正式归档对照、T07 复验和发布预演。
- [x] 发布 npm，核对 registry 完整性和实际安装。
- [x] 推送 main 与 v2.2.0 标签，验证官网及任务状态。

### 2026-12-22 发布前核验

- 确认 npm 官方仓库的 `latest` 为 2.1.6，发布账号有读写权限，2.2.0 与远端标签均未占用。更新日志写入发布日期，升级指南优先说明 npm 安装。回归复现同版本正式文档与预览文档共用缓存地址，改为在文档包地址附加内容摘要。相同内容重复构建地址稳定。
- macOS、Node 22.22.0、npm 10.9.4。独立检出执行离线 `npm ci`、`npm run build`、`npm run docs:build`、两份脚本的 `node --check`、`npm run lint` 和 `git diff --check` 通过。官网 37 页，专项文档用例 5 通过，隔离 `npm test` 206 通过、0 失败、0 跳过，包含专项。使用临时 demo 模型和空配置。
- `npm pack --offline` 共 432 个文件，553,838 字节。逐文件比对候选包，清单、文件权限及除 CHANGELOG 和升级指南以外的内容不变。正式包保存在本地 `outputs/releases/2.2.0/final/fsiaonma-elpis-2.2.0.tgz`。实际归档、T07 及 `npm publish --dry-run` 的完整性均为 `sha512-0XhsYziM+WIHOP+1GP4ugXC0JGnsfMJQlBPq9/Hru6A7L51V9yT7uwhrNMt6JJPN5XvhUH8xTIDzq1IepPm51g==`。
- `npm run compat -- --all` 11/11 通过，核对 20 个前端模板。Node 测试 624 通过、0 失败，Context、RepoMap 各跳过 2 条 Windows 专用测试。另有 4 个业务脚本通过。Demo 无测试脚本，安装、入口、Job 和构建通过。业务目录快照一致。报告见本地 `outputs/compat/2026-12-22T06-43-52-360Z-uhLcyK/report.md` 和同目录 JSON。未在真实外部模型、生产数据库或 Windows 上测试。

### 发布后验收

- 使用已验收归档执行 `npm publish`，指定公共访问和 `latest`。首次查询时 registry 仍返回旧版本，未重复发布。北京时间 2026-12-22 15:24:39，官方仓库记录了 [@fsiaonma/elpis@2.2.0](https://www.npmjs.com/package/@fsiaonma/elpis/v/2.2.0)。匿名 `npm view` 确认 `latest` 为 2.2.0、SHA-512 和 SHA-1 均匹配。[公开归档](https://registry.npmjs.org/@fsiaonma/elpis/-/elpis-2.2.0.tgz)与验收包逐字节一致。
- 离线优先安装因旧索引返回 `ETARGET`。在全新临时项目使用独立缓存和 `--prefer-online` 执行 `npm install --save-exact @fsiaonma/elpis@2.2.0 --ignore-scripts`。核对 `npm ls`、锁文件下载地址及完整性，CommonJS 根入口 23 个值、Nest 入口 20 个值，原生 ESM、最小 Job 和 Nest 注入通过。验证未运行第三方安装脚本。
- 发布提交 [6f764e7](https://github.com/fsiaonma/elpis/commit/6f764e7f63c0b9e4ea89e1b6e1a4c89f589ffc66) 与附注标签 [v2.2.0](https://github.com/fsiaonma/elpis/tree/v2.2.0) 一次性推送。核对远端标签指向发布提交。此后的验收记录单独提交，不移动标签。
- [GitHub Pages 部署](https://github.com/fsiaonma/elpis/actions/runs/51000716853)成功。线上首页、文档包、脚本和样式均与验收文件逐字节一致。检查 37 页正式文档、[更新日志](https://fsiaonma.github.io/elpis/#changelog.md)和[升级指南](https://fsiaonma.github.io/elpis/#guide/upgrade-2.2.md)，预览开关已关闭。发布未修改业务仓库或升级业务依赖。

## T07 · 业务项目升级到 2.2.0（11/11 已完成）

发布时的 11 项隔离验证只证明候选包可用。这里按业务清单、锁文件和实际安装都已切换到官方版本，且构建和回归通过的项目计数。各项目在自己的 `sdd/upgrade-elpis-2.2.0/tasks.md` 中记录实施过程。

| 批次 | 项目 | 核对重点 | 状态 |
| --- | --- | --- | --- |
| 1 | elpis-fitroom、elpis-careermap | 原版均为 2.1.6，无链接，工作区干净，有离线业务回归 | 已完成 |
| 2 | elpis-lens、elpis-eval、elpis-rag、elpis-radar | 浏览器端到端测试、评测与检索、离线内容构建的输出范围 | 已完成 |
| 3 | elpis-context、elpis-repomap | 从 2.1.0 升级，保护既有工作区改动，覆盖 MCP 和平台差异 | 已完成 |
| 4 | elpis-demo、elpis-playlab、elpis-wayplay | 本地链接和 file 依赖切换、项目内类型解析、Demo 运行验证 | 已完成 |

### 第一批 · 2026-12-22

- 两个项目均固定 `@fsiaonma/elpis@2.2.0`。旧版和新版副本按各自锁文件独立安装、构建及回归，实际工作区再验证。两边各 432 个包文件与 npm 正式归档逐字节一致。各自执行 `npm run compat -- --project <项目目录名>`，试装、最小 Job、生产构建、2 个模板和业务脚本均通过。
- FitRoom 的 `test:fitroom` 8 组检查通过。旧版复现临时探测错误后，按原有 POST 成功状态 201 复验布局体检和无密钥 SSE。报告在本地 `outputs/compat/2026-12-22T07-58-30-286Z-QEy1RG/report.md`。
- Careermap 的 `test:world` 47 项通过，旧 Trace 能查询且文件未改写。用原版锁文件复现根版本过期，两处同步至清单已有的 0.2.0，未更改应用版本。报告在本地 `outputs/compat/2026-12-22T08-10-06-565Z-Bzt3z4/report.md`。
- 本批未修改产品源码、用户数据或本地链接。两个项目均保留原有大于 500 kB 的分包提示。未调用真实模型、支付服务或进行浏览器交互验收。

### 第二至四批 · 2026-12-22

- 写回后 T07 复验 9/9 通过，报告在本地 `outputs/compat/2026-12-22T09-12-07-385Z-hiHIDA/report.md`。三份报告使用相同的正式归档，11 个项目均从各自的 `node_modules` 加载 2.2.0。
- Lens、Eval、RAG、Radar 分别通过 42、9、2、99 项测试。Radar 离线生成的快照留在副本中。
- Context、RepoMap 分别通过 229、237 项测试，各跳过 2 条 Windows 专用测试。RepoMap 另通过 6 项 MCP 测试。
- 上述两项测试计数包含当时工作区未提交的业务和测试改动。仅提交升级时，两项目原 `npm test` 分别仅运行 1、0 项。随后分别以 `e7ec58e`、`2c04c02` 恢复 TypeScript 回归；GitHub Actions 的 Linux 与 Windows 检查均通过。详见各项目升级记录。
- Demo、Playlab、Wayplay 改用项目内的 Nest 类型。Playlab、Wayplay 的业务脚本通过。Demo 无通用测试脚本；旧版 2.0.0 缺少 `i18n.js`，构建返回成功却未生成模板。2.2.0 生成 5 个模板，另用本地模型验证登录拦截、6 个 Agent 和 HTTP 请求。未调用真实外部模型。

## T03 后续待办（未启动）

- [ ] 预算限制。另行定义用量口径、委派汇总及超限处理。
- [ ] 人工审批。另行定义审批对象、等待状态和恢复执行条件。

## T01 验证记录

在 [agent.graph.ts](../../app/ai/runtime/langgraph/agent.graph.ts) 中围绕规划和每次执行采集时间，单次及并发调用共用 `executeAndRecord`。[编排器](../../app/ai/runtime/langgraph/langgraph-orchestrator.service.ts) 保留步骤传入的起止时间。委派沿用原路径，未改公开契约、存储和事件格式。构建前后比较了 89 份生成的类型声明，内容一致。

用 `_harness.js` 在规划、Skill、Tool 内部分别等待 25、125、40 ms。以下为两次运行的实测样本，单位为毫秒。验收检查步骤覆盖调用内部的等待区间，允许调度开销。

| 步骤 | 修复前实测 | 修复前 Trace | 修复后实测 | 修复后 Trace |
|------|-----------:|-------------:|-----------:|-------------:|
| plan | 26 | 0 | 26 | 26 |
| skill | 126 | 0 | 125 | 126 |
| tool | 42 | 0 | 42 | 42 |

| 命令 | 修复前 | 修复后 |
|------|--------|--------|
| `npm run build` | 通过 | 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/trace-timing.test.js` | 新增 4 项全部复现失败 | 4 通过，另重复 5 轮均通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` | 原有 34 通过 | 38 通过，含异常、取消、委派、用量及 Trace 写入 |
| `npm test` | 80 通过 | 84 通过，0 失败，0 跳过 |
| `npm run lint`、`git diff --check` | 未单独运行 | 通过 |

- Node 22.22.0、npm 10.9.4。为避免测试临时改名同级 demo 目录和启动外部 MCP 服务，全量测试在临时副本运行，使用同一份构建产物、测试和依赖，复制 demo 的 `model/` 并使用空业务配置。基线首次因沙箱禁止监听 127.0.0.1 出现 7 项失败，允许本机监听后全部通过。
- 额外离线验证使用 Nest 应用上下文、本地 LLM Provider 和文件 Store。控制器序列化的 SSE step 与 done、落盘记录及 Trace 查询一致，缺少时间或耗时为零的旧记录可读取。Skill 抛错仍有计时，规划报错或被取消时未新增计划步骤。
- 计时沿用 `Date.now()` 的毫秒精度，瞬时步骤可为零，系统时钟调整可能影响差值。旧记录不回填。未连接外部模型，也未验证完整 demo 业务环境。

## T02 验证记录

- [Eval 断言](../../app/ai/eval/assertions.ts) 和 [Nest 入口](../../app/nest-public.ts) 新增 `stepsCalled`、`stepsSucceeded` 及对应的可选配置。两项均要求每个名称至少命中一次，失败时给出未满足的名称。旧配置和 `stepsContain` 保持原行为。
- 复现了只有 `plan.action.name = "retrieve"` 时，`stepsContain` 对 `retrieve` 和子串 `triev` 都返回 true。同一条记录在两项新断言下均不通过。执行中抛错只通过调用断言，正常返回或重试成功才通过成功断言。
- [回归用例](../../test/ai/eval.test.js) 还覆盖同名文本、嵌套委派、未注册或未声明的操作、多名称、空返回值、JSON 往返和旧断言组合。[使用文档](../../docs/ai/trace-eval.md) 给出判定表及示例。

| 命令 | 实施前 | 实施后 |
|------|--------|--------|
| `npm run build` | 通过 | 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/eval.test.js` | 兼容用例 1 通过，7 失败，旧实现忽略新配置且未导出新函数 | 8 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` | 38 通过 | 46 通过 |
| `npm test` | 84 通过 | 92 通过，0 失败，0 跳过 |
| `npm run docs:build`、`npm run lint`、`git diff --check` | 未单独运行 | 通过 |

全量测试沿用 T01 的隔离方式，使用同级 demo 的项目模型与空业务配置，未连接外部服务。独立 TypeScript 消费端通过 `tsc --strict --noEmit` 检查，原公开导出均保留。文档构建同步了包内已有版本号 2.1.6。

判断依据限于框架的执行记录。未知错误无法证明调用已经发生，无 `error` 的执行步骤表示执行器正常返回。业务结果是否符合预期需另外断言。

## T03 验证记录

- [GuardrailService](../../app/ai/guardrail/guardrail.service.ts) 通过 `ai.guardrail.validateArguments: true` 启用同步 JSON Schema 校验，默认关闭。复用已有 Ajv 依赖。[ExecutorService](../../app/ai/tool/executor.service.ts) 在声明、注册检查之后按 `inputSchema` 校验，保留两参数构造方式及旧错误码。
- [执行节点](../../app/ai/runtime/langgraph/agent.graph.ts) 区分非法 JSON 和合法空对象。拒绝时记录 `guardrail` 步骤、名称、操作类型、调用 ID、原因与 `GUARDRAIL_BLOCKED`，向模型回填失败消息，同批合法操作继续执行。拒绝的操作不满足 T02 的执行断言。
- [离线回归](../../test/ai/guardrail.test.js) 中，旧产物对仅允许 `preview` 的工具执行了 1 次 `apply`，开启新策略后为 0 次。覆盖默认行为、输入规则、参数修正、并发、委派、无效 JSON 和不可用 Schema。[使用说明](../../docs/ai/guardrail.md) 记录开关及限制。

| 命令 | 实施前 | 实施后 |
|------|--------|--------|
| `npm run build` | 通过 | 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/guardrail.test.js` | 3 项兼容用例通过，7 项新策略用例失败 | 10 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` | 46 通过 | 56 通过 |
| `npm test` | 92 通过 | 102 通过，0 失败，0 跳过 |
| `npm run docs:build`、`npm run lint`、`git diff --check` | 未单独运行 | 通过 |

全量测试沿用 T01 的隔离方式。另用本地模型替身验证 Nest Server 上下文与 `jobStart` 的配置合并和依赖注入，两条路径均拦截违规工具且保留同批合法 Skill。控制器 SSE、终态与文件 Trace 一致。Nest 公开导出、入口类型声明和 AI 契约未变。

未连接外部模型或真实 MCP 服务。规则依赖可信、与 Ajv 6 兼容的 Schema，不能替代业务权限检查。拦截步骤不复制参数值，已有规划步骤仍可能含参数。预算限制、人工审批未实施。

## T04 验证记录

- [记忆配置](../../app/ai/memory/internal/load-memory-config.ts) 新增可选的 `ai.store.memory.use`。[StoreModule](../../app/ai/store/store.module.ts) 通过原 `MEMORY_STORE` 工厂实例化自定义类并传入 `ConfigService`。省略时沿用文件实现。未改动模块注册、编排器、Checkpoint 接口或 `threadEnabled` 语义。
- [离线回归](../../test/ai/memory-store.test.js) 中，旧产物忽略自定义类，仍创建文件目录。修改后，Server 和 Job 的 `run` 与 `streamRun` 在同一上下文内共用实例。第二次调用读到第一轮内容，`maxTurns: 2` 只保存最后两条消息。确认关闭时释放实例，重复启动 Job 互相独立。无效配置与构造异常均在业务执行前暴露。
- [Nest 入口](../../app/nest-public.ts) 仅新增 `MemoryEntry`、`MemoryStore`、`ThreadCheckpoint` 类型导出。独立消费端通过 `tsc --strict --noEmit` 检查。对比基线，根入口 3 项和 Nest 入口 16 项运行时导出名称不变。

| 命令 | 实施前 | 实施后 |
|------|--------|--------|
| `npm run build` | 通过 | 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/memory-store.test.js` | 2 项兼容用例通过，5 项替换用例失败 | 7 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` | 56 通过 | 63 通过 |
| `npm test` | 102 通过 | 109 通过，0 失败，0 跳过 |
| `npm run docs:build`、`npm run lint`、`git diff --check` | 未单独运行 | 通过 |

全量测试沿用 T01 的隔离方式，使用 demo 模型和空业务配置。另将[文档示例](../../docs/ai/memory.md) 放入临时项目的 `config.local.js` 覆盖原文件配置。通过 Nest 控制器直接验证自动生成的线程 ID、普通响应、SSE 终态及文件 Trace，再用 `jobStart` 确认独立实例。默认和自定义文件记忆目录均未创建。

验证使用本地模型和进程内存储，未连接外部数据库或模型。示例不跨上下文持久化。替换记忆存储后，Trace 仍可能记录输入与输出，向量存储仍独立初始化。

## T05 验证记录

- [反馈转换](../../app/ai/eval/feedback.ts) 和 [Nest 入口](../../app/nest-public.ts) 新增 `createFeedbackCandidates`、`confirmedFeedbackCases` 及相关类型。前者核对 Trace 的 `runId`，用应用提供的同步函数脱敏，合并同一运行下内容相同的反馈。后者核对独立的审核记录和候选内容，按已有单轮用例格式导出。原有运行时导出全部保留。
- [回归测试](../../test/ai/feedback.test.js) 覆盖工具抛错、错误回答、脱敏和丢弃、串错运行、来源合并、重复投递、无效或冲突的审核、内容修改和纠错重放。验证了脱敏异常不携带原文，导出使用与校验相同的字段值。
- 另在临时 Nest 项目中用本地模型和文件 Trace 验证[使用示例](../../docs/ai/trace-eval.md)。用户、Observe 和 Eval 的 3 条反馈合并为 1 条候选，未审导出 0 条，使用模拟人工确认记录后导出 1 条。原回答「签收后 30 天」未通过，重放回答「签收后 7 天」通过。原 Trace 文件逐字节一致，未自动写入回归集。

| 命令 | 实施前 | 实施后 |
|------|--------|--------|
| `npm run build` | 通过 | 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/feedback.test.js` | 1 项原断言兼容用例通过，8 项因缺少转换接口失败 | 9 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` | 63 通过 | 72 通过 |
| `npm test` | 109 通过 | 118 通过，0 失败，0 跳过 |
| `npm run docs:build`、`npm run lint`、`git diff --check`、独立消费端 `tsc --strict --noEmit` | 未单独运行 | 通过 |

全量测试沿用 T01 的隔离方式。转换限于单轮文本和 `outputContainsAny`，只能检查期望片段。脱敏效果、审核人身份、跨批次去重及持久化由应用和平台负责。未接入外部模型、Observe 或 Eval 平台，未更改 Trace、HTTP、SSE 或断言语义。

## T06 验证记录

- 对照 Elpis 的 stdio MCP 客户端和同级 demo 的 `parse_resume` 确认场景。常驻 Python 进程处理上传的 PDF / DOCX，单次解析可能需要单独限制文件访问、CPU、内存和执行时间。保留现有 MCP 配置和调用行为，未改动 demo。
- [外部执行接口](../../app/ai/sandbox/sandbox.ts) 通过 [Nest 入口](../../app/nest-public.ts) 导出 `runInSandbox`、`SandboxError` 和适配器类型。按次生成执行 ID，限制转发字段，校验资源参数及返回文本字节数，分别控制执行和清理的等待时间。预先取消不分派，已分派的调用按执行 ID 请求一次清理。没有本地执行回退。
- [回归测试](../../test/ai/sandbox.test.js) 覆盖旧调用、并发、委派、Guardrail、Trace、错误脱敏、超时、迟到响应、清理失败和取消。追加检查复现并修复了无效信号误入清理、清理期间取消仍返回成功的问题。
- 从[接入文档](../../docs/ai/sandbox.md) 提取 Skill 和适配器示例，在临时 TypeScript 项目编译，再用本地模型和测试客户端验证 Nest Server 的 `run`、`streamRun` 和 `jobStart`。三次调用的执行 ID 独立、清理记录对应，文件 Trace 与返回步骤一致，未记录服务端文档引用。另验证了 Job 取消通知及独立清理。原公开运行时导出均保留。

| 命令 | 实施前 | 实施后 |
|------|--------|--------|
| `npm run build` | 通过 | 通过 |
| `_ENV=local ./node_modules/.bin/mocha test/ai/sandbox.test.js` | 1 项兼容用例通过，11 项因缺少外部执行接口失败 | 12 通过 |
| `_ENV=local ./node_modules/.bin/mocha 'test/ai/**/*.js'` | 72 通过 | 84 通过 |
| `npm test` | 118 通过 | 130 通过，0 失败，0 跳过 |
| `npm run docs:build`、`node --check docs/app.js`、`npm run lint`、`git diff --check`、独立消费端 `tsc --strict --noEmit` | 未单独运行 | 通过 |

全量测试沿用 T01 的隔离方式。此次仅验证接口契约，未部署隔离服务或解析真实用户文档。宿主权限隔离、CPU 和内存限额执行、响应读取上限、远端终止及最终回收需由外部环境实现并另行验证。Job 取消可能先于清理完成，不能以本地等待结束判断远端资源已释放。
