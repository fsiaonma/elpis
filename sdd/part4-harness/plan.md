# Part4 plan · 实施路线

> 技术方案。需求见 [spec.md](spec.md)，执行顺序及验证结果见 [tasks.md](tasks.md)。

## 实施前的源码核对

基线为 `main` 上的 `@fsiaonma/elpis@2.1.6`，HEAD 为 `ede2797cc63b7ecdc1e237acff221d958cc60e31`，与交接快照相同。历史的 72 通过、8 跳过来自缺少同级 demo 的环境，当前结果单独记录。

| 路径（相对仓库根目录） | 已有能力与边界 |
|---|---|
| `app/elpis.module.ts`、`app/ai/ai.module.ts`、`app/ai/runtime/runtime.module.ts` | Server 和 Job 都加载 AiModule。RuntimeModule 直接依赖 Memory、Trace、Guardrail 等模块，Job 使用独立 Nest 上下文。 |
| `app/ai/runtime/langgraph/`、`app/ai/tool/executor.service.ts` | 两种运行入口共用 plan → execute → observe 图和 hooks。Executor 按 Agent 声明分派，捕获 Skill / Tool 异常并返回含 error 的结果。编排器负责委派、取消和递归汇总用量。 |
| `app/ai/trace/trace.service.ts`、`app/ai/store/` | Trace 已按 runId 合并、串行写入，结束写入成功后从 Store 读取。文件实现先写临时文件再改名。StoreModule 默认构造文件存储并创建目录，向量另可选 Qdrant。Part3 的纯接口目标与现有默认实现有差异。 |
| `app/ai/ai.controller.ts`、`app/nest-public.ts`、`index.js`、`nest.js` | HTTP 层直接序列化 step，成功的 done 包装 RunResult。根入口提供启动函数，Nest 入口已导出编排器、工具注册表、契约和 Eval 函数。 |

## T01 · 改哪 / 不改哪

交接快照中约 125 ms 的 Skill 记录为 0 ms。原图在 `await` 结束后才调用 hooks，普通步骤未带起点，`recordStep` 用同一个当前时间补起点并无条件覆盖终点。持久化收到的区间已经失真。

1. 用 `test/ai/_harness.js` 的脚本 planner 和真实 Executor 复现。对照调用内部实测边界，给并发调用安排不同的起止点，避免用定时器目标毫秒数做等值断言。
2. 在 `agent.graph.ts` 的 `planner.plan`、每次 `executor.execute` 前后采集时间。单次和 `Promise.all` 共用逐次计时逻辑。保持执行步骤按完成顺序上报、观察消息按原调用顺序回填。
3. 在 `langgraph-orchestrator.service.ts` 的 `recordStep` 保留传入的时间，仅对缺失时间回退。沿用同一条记录写入结果、Trace 和事件。保留 `invokeDelegatedAgent` 独立计时和普通执行步骤对 `invoke_agent` 的排除。
4. 仅检查实际生成的步骤。执行失败保留错误，规划抛错和取消沿用原收尾逻辑。保持 Step 字段、图状态、事件、TraceService、Store、Eval 与配置不变。

## T02 · 改哪 / 不改哪

1. 在 `test/ai/eval.test.js` 从公开 Nest 入口复现旧行为。`stepsContain` 对任一名称匹配字段或整步 JSON 子串，仅 `plan.action.name` 命中也会通过。锁定旧行为和旧失败提示。
2. 在 `app/ai/eval/assertions.ts` 扩展 `AssertSpec`。两项新断言共用遍历逻辑，按 `type`、`name` 和 `error` 判断，仅沿委派的 `steps` 下钻，不搜索业务载荷。按未满足的名称报告失败。
3. 对照 `ExecutorService` 和 `executeAndRecord`，正常返回可没有 `result`，执行中抛错分别产生 `SKILL_ERROR`、`TOOL_ERROR`。输入无效、未声明、未注册及来源不明的错误均不足以证明实际调用。委派自身沿用独立的 `delegation` 类型。
4. 在 `app/nest-public.ts` 导出布尔函数，更新 `docs/ai/trace-eval.md` 及站点产物。复用 `_harness.js` 核对真实执行步骤、失败、嵌套委派和 JSON 往返。保留既有断言、运行时与包入口。

## T01 / T02 审查补充 · 委派

1. 使用脚本规划器、真实 TraceService 和文件 Store，分别验证两级委派、子规划失败、取消及流式事件。检查落盘内容，避免只对比共享对象的内存引用。
2. 在 `invokeDelegatedAgent` 中将子运行的步骤数组传给下一层委派。子运行异常复用 `handleRunError`，在统一收尾处补齐结束时间和终态事件。保留原断言、存储协议和 Executor 错误回填。

## T03 · 改哪 / 不改哪

1. `GuardrailService.check` 已对主输入和委派输入做关键词、正则检查。Executor 按 Agent 声明分派，编排器限制迭代次数、图递归、委派深度和环。Planner 用 `inputSchema` 声明工具参数，但模型生成的参数仍能直接进入执行函数。
2. 用 `_harness.js` 接入真实 GuardrailService，先在旧产物上验证不合规参数会触发业务操作。覆盖默认关闭、拒绝、重试、并发、委派、异常 Schema 和旧输入规则。
3. 复用现有 Ajv 依赖，按开关在 GuardrailService 内检查 Schema。ToolModule 引入已有 GuardrailModule。Executor 在声明和注册检查通过后、调用业务函数前校验，不转换类型、不改写参数。保留解析失败标记，以便区分无效 JSON 与合法空对象。
4. `executeAndRecord` 在跳过普通 `invoke_agent` 记录前处理拒绝，复用执行 hook 和 `GUARDRAIL_BLOCKED` 错误。观察消息继续按调用 ID 回填，其他调用独立执行。核对真实 Nest 装配、Trace 和 T02 断言，不改 Eval、存储或公共协议。

### T03 审查补充

1. 以本地响应驱动真实 LangChain 解析和规划，核对单个非法调用、混合批次、缺失 ID、关闭校验及下一轮消息。重复执行相同输入，核对正则状态。
2. 在规划器把非法调用交给已有的 JSON 校验路径，按配置补齐缺失的 ID。输入检查隔离有状态的正则。复用 Executor、Trace 和 Eval，不新增策略开关。

## T04 · 改哪 / 不改哪

1. Server 和 Job 通过 `ElpisModule` 引用同一套 `AiModule`。`RuntimeModule` 依赖 `MemoryModule`，主线程两种运行入口均通过 `CheckpointService` 读写。`ai.agent.threadEnabled` 仅用于配置接口。`StoreModule` 启动时构造 `FileMemoryStore`，构造函数立即创建目录。
2. 先在临时业务目录以本地模型验证真实 Server 模块和 `jobStart`。分别检查 Provider 实例、跨轮上下文、保存的消息和磁盘目录，覆盖默认配置、替换、无效配置与上下文关闭。
3. 沿用 LLM、Embedding 和 Chunker 的 `use` 配置习惯。在现有 `MEMORY_STORE` 工厂内选择实现，默认分支才解析文件路径。自定义类接收 `ConfigService`，启动时检查 `load` 和 `save`。沿用 Nest 管理实例的生命周期。
4. 从 Nest 入口导出已有记忆契约类型，补充配置说明。保留现有注入令牌、消息截断、编排器和存储协议。MCP 已有连接开关，本次不增加模块开关或修改其他 Provider。

### T04 审查补充

1. 自定义存储分别模拟读取失败、线程 ID 不符和保存失败。通过真实 Server、Job、两种运行入口及文件 Trace，核对模型调用、写入范围、错误传播与资源释放。
2. 在 CheckpointService 校对返回的线程 ID。在编排器原有异常处理范围内加载检查点、组装上下文，复用 Trace 收尾逻辑。保留现有保存时序、文件命名、注入令牌和生命周期。

## T05 · 改哪 / 不改哪

1. `TraceService` 已按 `runId` 保存输入、Agent、步骤和输出。委派记录的 `childRunId` 指向独立 Trace。现有 Eval 由业务脚本读取 `{ id, agent, input, assert }` 并调用 `runAssertions`，框架没有反馈协议。
2. 在 `test/ai/feedback.test.js` 通过公开 Nest 入口测试。让 `_harness.js` 的 Trace 替身保留已有的运行元数据，先验证错误回答确实无法通过断言，再验证纠错、去重、人工确认和重放。
3. 在 `app/ai/eval/feedback.ts` 提供无状态转换。按 `runId` 核对反馈，脱敏函数只接收输入和纠错内容。对运行 ID、Agent、脱敏输入与期望片段生成稳定候选 ID，批内按 ID 合并来源，供平台跨批次去重。
4. 分开传递候选和受信审核记录。导出时复核候选 ID，按已确认的样本构造单轮 `outputContainsAny` 用例。更新 Nest 入口和使用文档。保留原有断言、Trace 结构和运行链路，不增加 HTTP 端点、自动写库或审核服务。

### T05 审查补充

1. 通过公开入口回放已确认的候选和损坏记录，验证审核冲突优先、合法来源合并和空记录处理。以独立 Node 进程验证异步脱敏异常，核对共享内存视图和普通输入副本。
2. 在反馈转换中隔离脱敏输入并处理误传的 Promise。导出时校验待审状态和来源。保留候选 ID、独立审核记录、同步接口和回放断言。

## T06 · 改哪 / 不改哪

1. [MCP 示例](../../docs/ai/mcp.md) 和 [委派示例](../../docs/ai/multi-agent.md) 使用 `parse_resume`。只读核对同级 demo 的 `app/agents/resume-analyst.agent.ts`、`app/modules/resume/session-tools.ts` 及 `mcp-servers/resume-parser-py/server.py`，现有解析器按路径和扩展名检查后用 pdfplumber 或 python-docx 处理文档。隔离需求是把单份上传文档的解析工作移出常驻服务的宿主权限和资源范围。
2. [MCP 客户端](../../app/ai/mcp/mcp.client.ts) 的 stdio 进程继承宿主环境，请求超时只移除待处理项。[Job](../../app/job/job.ts) 的超时通过信号结束等待。两者都没有单次解析的资源边界。现有 `SkillContext` 已携带服务端上下文、`runId` 和 `signal`，可直接复用。应用选择新路径时应移除对应的本地 MCP 配置，保留原路径的应用无需迁移。
3. 先通过 Nest 公共入口补 `test/ai/sandbox.test.js`，用测试适配器模拟执行、拒绝、迟到结果和清理。通过 `_harness.js` 验证模型不能改变服务端文档引用、参数被拦截时不会分派、同一运行内并发调用独立清理。
4. 在 `app/ai/sandbox/` 定义 `SandboxAdapter` 和 `runInSandbox`。逐项复制请求字段，执行和清理分别计时，按调用 ID 清理。更新 Nest 入口和接入示例。沿用已有 Skill 执行、错误和 Trace 记录路径，不新增 HTTP 端点、默认适配器、运行时依赖或跨仓库改动。

### T06 审查补充

1. 通过 Nest 公开入口模拟事件循环延迟、共享取消信号、清理期间取消、适配器方法读取异常和迟到响应。核对分派次数、清理 ID、错误码、信号与监听器释放。通过 Skill 核对回填和 Trace 中的异常文本。
2. 每阶段设置独立时限，使用单调时钟复核返回时刻。隔离给适配器的中止原因和对调用方的错误，使用 Node 的取消监听接口并在收尾释放。沿用已有清理协议、错误码、Skill、Agent 和 Job 生命周期。

## T01～T06 跨模块集成审查

1. 通过同一编排器连续、嵌套及并发调用，对照事件、结果和文件 Trace。将流式委派上下文限制在本次图执行内，避免继承其他根运行的步骤和事件队列。
2. 按场景逐个检查中止消费、取消和迭代边界，使用可控的测试适配器核对执行与清理、错误传播和记忆。先在旧构建上复现，再修改对应路径，验证通过后进入下一场景。
3. 用可控的快慢两轮复现同一线程旧快照覆盖新消息。仅串行化本上下文同一线程的存储操作，提交时检查是否已有其他轮次保存。覆盖截断、写入失败、提前退出和不同线程。保留并发规划与执行。
4. 核对内置委派工具的输入拒绝与参数拒绝是否走同一记录路径。只将内置工具明确返回的 Guardrail 拒绝交给已有执行节点处理，保留业务工具返回值和直接调用协议。
5. 在临时业务目录用本地模型、真实 Nest 装配和可替换的记忆存储完成 Server → 文件 Trace → Feedback → Job 回放。核对异常脱敏、严格断言和确认前后差异。保留包入口、配置默认值和存储协议。
6. 用独立 Node 进程检查 Nest 入口先加载的路径，避免测试进程中已缓存的模块掩盖循环引用。内置委派工具在实际执行时再解析编排器。保留注册表、ModuleRef 和原注入令牌。

## T01～T06 发布前审查

1. 构建并记录全量基线。对比干净目录与已有产物下的本地 `npm pack`，用临时配置样本核对归档清单和入口依赖，复现后再调整打包规则。
2. 将归档解包至独立消费端的 `node_modules`。检查根入口、Nest 入口和 Express 扩展，编译严格类型示例并在 Node 中加载，对照审查前的公开导出。
3. 核对 README 的本地链接、文档中的入口示例和静态站点，重建并比对文档。保留已有页面内容。
4. 在临时目录使用旧项目源文件及配置做编译和启动验证，检查旧数据读写。用本地替身隔离外部服务，复跑构建、专项和全量测试。记录未覆盖的环境。

## T07 · 多项目升级兼容性

1. 复用发布前的 `npm pack` 和消费端检查。实现仓库内的 `npm run compat`，默认列清单。按目录名选择已发现项目，不执行用户传入的任意命令。区分声明范围、锁文件和安装目录，排除自身、无直接依赖的仓库和嵌套 fixture。
2. 用临时 Git 项目和同版本不同内容的测试包先验证工具。通过 Git 的只读清单复制工作区文件，包含未忽略的新源码，跳过已删除文件、旧产物和本地配置。拒绝沿链接写回源码。各项目只在临时目录安装，使用 npm 离线缓存，禁用安装钩子，不传递业务服务密钥。
3. 对照 11 份脚本，优先运行聚合 build，否则按 build:modules 与生产前端脚本组合。覆盖 test、test:world、test:fitroom、test:lab、test:engine 和 mcp:test。避免 dev/watch、发布、部署和线上评测。Vite 的现有包装器可能捕获异常后仍以 0 退出，核验新模板和实际脚本。另用最小本地 Job 验证运行时，不引入业务配置或外部模型。
4. 核对归档完整性与解析路径，按项目串行执行，有界等待并回收子进程。对失败项在新目录用原锁定版本核对，纯本地链接缺少独立版本时标注。写出简报和结构化结果，常规输出省略逐行日志。核对运行前后业务文件与 Git 状态，复跑框架构建、专项和全量。
5. 首轮复现后补充。用两个真实 Vite 入口共享 CSS，检查清理占位块前后模板与磁盘的差异，仅调整生产模板收集时机。对使用 Node 测试运行器且按 dist 查找用例的项目，核对 app 下测试文件与编译输出，必要时用临时 tsconfig 补齐。保留原构建配置与原测试命令。

## T01～T07 最终发布前审查

1. 记录当前构建、归档和隔离全量测试基线。按包内容、API、文档、旧项目的顺序逐项复核。遇到问题先补失败测试，修复后复测再继续。
2. 以独立 npm 消费端验证真实归档，核对声明与运行时、历史导出和示例。检查站内链接、导航和文档重建结果。
3. 用 demo 源码副本和本地模型做旧项目运行验证。完成框架构建及回归后运行一次 `npm run compat -- --all`，核对同一归档的结果、跳过项和业务仓库前后状态。

## 2.2.0 正式版本发布准备

1. 读取版本标签到当前工作树的差异和 Pages 构建流程。记录原业务目录基线及 2.1.6 锁文件。先补版本一致性、归档、双语入口与官网内容的失败测试。
2. 仅更新包版本及锁文件的两处根版本。根 CHANGELOG 作为官网更新日志的来源，升级指南直接使用官网 Markdown。检查打包内容、双语链接、站点缓存版本和移动端导航。
3. 在隔离副本运行框架全量回归，构建并预览官网，检查本地归档与旧 demo。执行 `npm run compat -- --all`，对比归档标识、11 个原仓库和本地链接，分别记录通过、失败与未验证项。准备阶段不创建发布标签，不发布 npm。
4. 以远端 main 为基线，仅用官网源文件和作为站点输入的根 CHANGELOG 独立构建。待发布文档使用日志中显式标明的预览版本。仅推送官网文件，核对 Pages 部署状态以及线上版本和内容。

## 2.2.0 发布前合入 main

1. 核对分支、工作区、远端 main、版本和待提交路径。在独立检出中仅叠加拟提交的变更，按锁文件安装，使用临时 demo 模型与空配置完成构建、文档、Lint 和框架全量回归。
2. 核对本轮打包结果与留存归档、T07 报告的 SHA-512。归档完全相同则沿用同一归档的业务项目实测，若有变化先定位差异并重新验证受影响的内容。
3. 核对 Git 暂存树与已验证文件，统一提交并快进推送，核对远端提交和由包清单变更触发的 Pages 部署。

## 2.2.0 正式发布

1. 核对 main、远端标签、npm 官方仓库的版本、当前账号与包权限。临时授权配置仅在工作树外使用。
2. 更新发布文档，先补站点缓存回归。在独立检出按锁文件重建、执行框架全量回归与打包。比较候选与正式归档的路径和逐文件内容，确认变更限于发布说明。复验最终包，核对 T07 报告标识。
3. 先对验收的归档执行发布预演。发布前确认版本仍未占用，使用同一归档发布。若发布响应中断，先查官方仓库，避免重复提交。确认 npm 版本和完整性后推送 main 和带说明的版本标签。
4. 验证 registry 实际下载、临时项目安装、公开入口、标签和 Pages 站点，更新任务板。保留本地报告与正式归档，临时依赖及登录配置用后清理。

## 验证顺序

按 `package-lock.json` 核对依赖。先 `npm run build`，运行相关测试及 `npm test` 取得基线。新增测试先在未修复的产物上验证失败，修复后重新构建，再跑专项、AI 目录和全量测试。记录环境差异、跳过原因和未验证项。若同级 demo 配置会启动外部服务，使用隔离副本和本地项目数据，保留原测试脚本。
