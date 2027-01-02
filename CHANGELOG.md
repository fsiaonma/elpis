# Elpis 更新日志

## 3.1.1 · 2027-01-02

`npm install --save-exact @fsiaonma/elpis@3.1.1`

- npm 包移除库存示例和专用验收脚本。Web、Agent 可选初始化只写入 package.json、.gitignore、AGENTS.md 与 sdd/README.md，开发者自行定义业务。
- 已有应用不用重新初始化。依赖旧版示例路径的练习保留原锁，详见[升级与回退](./docs/guide/upgrade-3.0.md)。框架运行时与公开类型不变。

## 3.1.0 · 2026-12-31

### 3.0.0 → 3.1.0

`npm install --save-exact @fsiaonma/elpis@3.1.0`。已有项目先保存代码、锁、配置与数据备份，按[升级和回退指南](./docs/guide/upgrade-3.0.md)在副本验证。

- 开发者可预览 Web 和离线 Agent 两种起步模板，确认后生成项目、AGENTS.md、业务清单和首个回归用例。随包附四个可选 Codex Skill，分别用于开发、排障、权限检查和修复验证。
- `elpis delivery` 支持从需求、文件或能力 ID 查找相关业务并生成验证计划。应用仍负责授权、独立预期和发布决策。反馈评审拒绝编号只差首尾空白的自审。
- 有权保留执行记录的应用可选择 `ai.store.trace.mode = 'summary'`。摘要用 runId 关联已执行的业务，保留旧 Trace 的读取支持。既有记录不会自动脱敏，回退到 3.0.0 前须恢复旧版留存策略。
- 运行时不再直接依赖 `superagent`、`generate-password` 和 npm 的 `path` 包。应用直接使用的第三方包应由应用声明。最低 Node.js 版本仍为 22.12.0。

[开发与模板](./DEVELOPMENT.md) · [版本差异](https://github.com/fsiaonma/elpis/compare/v3.0.0...v3.1.0)

## 3.0.0 · 2026-12-29

[Elpis 3.0.0](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.0.0) 已在 npm 发布。使用 `npm install --save-exact @fsiaonma/elpis@3.0.0` 安装。

### 2.2.0 → 3.0.0

2.2 已经能运行 Agent、记录 Trace、执行回归断言。3.0 把编程助手的工作扩展到改代码前后。它可以从一项业务找到规则、实现和调用方，改完后再检查谁实际读了哪些数据、最终回答是否正确。普通服务和 Agent 可以共用同一份业务规则。

[完整升级与回退指南](./docs/guide/upgrade-3.0.md) · [运行库存示例](./docs/guide/ai-maintenance.md) · [两个正式标签的源码差异](https://github.com/fsiaonma/elpis/compare/v2.2.0...v3.0.0)

### 升级前必须核对

| 范围 | 2.2.0 | 3.0.0 的变化与应用动作 |
| --- | --- | --- |
| Node.js | 包未声明最低引擎版本 | 应用至少需要 22.12.0。先核对 CI、容器和部署机。 |
| 内置 AI HTTP | 既有签名校验 | 保留签名，非本地环境另需配置 `ai.access`。按身份和动作授权，复核线程与 Trace 归属。旧的无归属线程不会自动迁入。 |
| 返回数据与 SSE | 客户端可能读取原始步骤、参数和结果 | 列表、步骤与 Trace 返回摘要，回答由应用筛选。保留 `step`、`delta`、`done`。断流时先查业务结果，避免重复写入。 |
| 网络与存储 | 原签名时间和写入行为 | 签名允许前后各 10 分钟偏差。校准时钟，复验代理、拒绝和重定向。会话写入失败不交付成功回答，Trace 持久化用 `TraceService.flush(runId)` 单独确认。 |
| 数据库 | Knex 0.19.5 | 锁文件升级到 Knex 3.3.0。沿用 `db` 和 mysql2，检查类型、原生 Promise、实际查询结果、事务与断开连接。 |
| 模型与校验 | LangChain Core 0.3、LangGraph 0.2、Zod 3 | 升至 Core 1、LangGraph 1、Zod 4，同步更新 OpenAI SDK。复验应用类型、自定义提供者和网关。`openai-compatible` 仍走 Chat Completions。 |
| 应用依赖 | Axios 0.19，框架依赖包含开发与业务工具 | Axios 升至 1.x，保留框架 `curl` 的旧查询格式。直接使用 `nodemon`、`echarts`、`node-schedule` 的应用需自行声明依赖。 |

### 按需采用的新能力

- **普通业务**可从 `@fsiaonma/elpis/core` 加载和绑定业务声明。在 Server 或 Job 的启动选项里使用 `aiRuntime: false` 可跳过内置 AI 装配。默认仍开启，安装依赖不变。
- **编程助手**可用 `elpis capability` 查询声明、核对引用、生成快照，用 `impact --strict` 重扫指定范围的调用方。离线结果不能证明运行时已注册或已授权。
- **业务验收**可核对 Skill 绑定和部署版本，按独立预期分别检查执行、实际取数和回答。原包入口、Nest 入口、Express 类型、旧 Trace 和已有断言继续可用。
- **单包交付**涵盖 RepoMap、Context、Observe、Eval 和 Sandbox。独立 Harness 项目已停止维护。保留 `runInSandbox` 适配器。显式使用内置执行器才需要本机 Docker 和已审核镜像，禁止宿主回退。

**回退准备**请在升级前保留 2.2.0 的源码、配置、锁文件、构建和数据备份。在应用副本里验证拒绝访问、成功读取、会话续写、断流和恢复，再切换线上流量。[工程基准](./docs/guide/benchmark-3.0.md)列出了实测范围和仍待验证的模型收益。

<details>
<summary>展开 3.0.0 发布前的四份本地候选记录</summary>

以下保留各候选版当时的验证状态与风险判断。这些版本均未发布到 npm。

#### 3.0.0-rc.2.19

本地 RC2 可靠性修订，包含 V3-17、V3-18 的依赖修订。未发布到 npm。

- 签名时间按双向 10 分钟窗口校验。未发送的 403、302 异常明确结束，断连后的迟到授权不能启动运行。限制个性化响应缓存。
- SSE 等待可写事件，传输失败不补发终态。会话提交失败不交付成功回答。文件记忆先写临时文件再替换。Trace 读取可随请求取消。
- 按[升级与回退指南](./docs/guide/upgrade-3.0.md)复核代理、业务授权、断流与存储。客户端缺少终态时先核实业务结果。

#### 3.0.0-rc.2.18

RC2 的本地 AI 依赖安全修订版，包含上一版的数据库修订。未发布到 npm。

- 升级 LangChain、LangGraph、OpenAI SDK、LangSmith 与 Zod，移除旧 AI 依赖链引入的 uuid 版本。应用需按自身锁文件重新审计。
- `openai-compatible` 继续使用 Chat Completions。保留自定义模型与嵌入接口、工具授权、Elpis 文件会话和 Trace 格式。按[升级与回退指南](./docs/guide/upgrade-3.0.md)在隔离副本检验网关协议、类型和历史数据。

#### 3.0.0-rc.2.17

RC2 的本地数据库安全修订版。原归档保留，试装前核对版本和 SHA-512。

- 数据库依赖由 Knex 0.19.5 升至 3.3.0，保留 mysql2、原有 `db` 配置和可选的 DatabaseProvider。未配置数据库的应用仍可直接启动。
- 使用数据库的应用请按[升级与回退指南](./docs/guide/upgrade-3.0.md)复核类型、原生 Promise、查询结果、事务和连接关闭。应用锁中仍可能有独立的旧版依赖。AI 依赖风险另行处理。

#### 3.0.0-rc.2

本地候选版，尚未发布到 npm。从 2.2.0 试装及回退请看 [3.0 迁移指南](./docs/guide/upgrade-3.0.md)。本版继续在一个包里支持传统系统和 AI 应用。

##### RC2 试装前

- 应用最低 Node.js 版本改为 22.12.0。源码开发另查迁移指南的工具链要求。确认文件名、SHA-512 和安装锁中的完整性，保留旧版本与存储备份。
- 非本地 AI HTTP 需要应用提供 `ai.access`。请检查权限、会话归属、精简的步骤和回答投影。生产依赖告警仍待解决。
- [独立开发对照](./docs/guide/benchmark-3.0.md)中，48 次合成任务有 16 次通过。单轮结果不足以确认跨模型收益或开发者选型。

##### 从 2.2.0 升级的累计变化

- 用 `@fsiaonma/elpis/core` 读取业务声明、绑定应用的授权和字段投影。原有根入口、Nest 入口及 Express 类型扩展保留。
- 新增 `elpis capability` 命令。AI 可在启动应用前查声明、核对来源、重建快照并发现新增调用方。真实注册需在应用上下文验证。见 [AI 接手指南](./docs/guide/ai-maintenance.md)。
- RepoMap、Context、Observe、Eval 和 Sandbox 随包提供。声明文件支持 .d.ts、.d.mts 与 .d.cts。Skill 可附带能力与版本信息，旧 Trace 仍可读取。内置 Sandbox 仅在显式执行获准任务时使用本机 Docker，保留旧适配器。
- 增加无密钥的库存示例、开发依赖模式和升级回退复验。两个应用的工程对照及限制见[基准报告](./docs/guide/benchmark-3.0.md)。
- V3-09 本地修订升级 Axios、Vite、Nest、Express、mysql2 和 Moment。保留前端 `curl` 旧查询格式。使用 nodemon、echarts 或 node-schedule 的应用需自行声明依赖。原 RC0 与本地修订包使用不同校验值，剩余依赖风险见迁移指南。
- V3-10 增加[严格业务验收](./docs/guide/ai-maintenance.md)。按独立审核的对象、身份范围、完整结果和回答核对取数记录与 Trace。旧审核和片段断言保持原有行为。
- V3-11 增加注册冲突定位。查询可选传入 `{ expectedRevision }` 核实当前 Skill 的能力 ID、实现引用和版本。同一 Agent 同名时按分派优先级仅向模型提供 Skill。保留旧查询形状和同名工具包装用法。
- V3-12 收紧内置 AI HTTP 访问，非本地需要应用配置 `ai.access`。隔离会话和委派，列表、步骤与 Trace 按权限返回摘要。新增 Trace 写入回执、限时、重试和关闭等待。上线前请看[迁移清单](./docs/guide/upgrade-3.0.md)。
- V3-13 支持 Server 和 Job 启动时显式关闭内置 AI 运行时，保留业务模块、Core 和签名校验。单独导入 `RagModule` 只装配向量存储。原应用默认开启 AI，安装依赖不变。
- V3-14 新增 `capability impact <id-or-task> --strict`，按目标重扫并报告范围、缺口和耗时。原快速查询保留。补充字面量延迟导入及类型引用，支持用唯一的公开标题定位引文。已有 v1 记录可读，新增引用须审核后再更新。

</details>

## 2.2.0 · 2026-12-22

从 2.1.6 升级时，现有项目可以沿用原配置、包入口、HTTP 和 SSE 协议。建议先在测试环境运行生产构建并验证会话续写，再逐项启用新能力。安装、验收和回退步骤见 [2.2.0 升级指南](./docs/guide/upgrade-2.2.md)。

### 升级后需要留意的行为

- 生产构建失败时，Vite 入口会向标准错误输出原因并设置非零退出码。原先只看退出码的流水线可能因此暴露已有的构建错误。
- 同一编排器内，同一线程的并发对话按提交顺序追加。读取检查点失败或线程 ID 不符时，本轮会在调用模型前结束，以免覆盖历史。保存失败会报告错误，此时 Trace 中可能已经有回答。
- Trace 的 `plan`、`skill` 和 `tool` 步骤按实际执行区间记录 Unix 毫秒时间戳。并发步骤可以重叠。旧记录仍可读取，无需回填。

### 新增的可选能力

- Eval 的 `stepsCalled` 检查是否实际调用，`stepsSucceeded` 还要求至少成功一次。两者精确匹配名称，覆盖子 Agent 的执行步骤。原有 `stepsContain` 保持原语义。
- `ai.guardrail.validateArguments` 默认关闭。开启后按同步 JSON Schema 校验 Skill 和 Tool 的参数，拦截无效调用并记录原因，同批合法调用仍可执行。
- Server 和 Job 可通过 `ai.store.memory.use` 指定实现 `MemoryStore` 的类。未指定时继续使用文件存储。
- `createFeedbackCandidates` 把同一 `runId` 的反馈转为脱敏候选，`confirmedFeedbackCases` 只导出有独立确认记录的用例。
- `runInSandbox` 允许 Skill 显式调用外部适配器。应用负责授权，外部服务负责资源限制、终止与回收。现有 MCP 调用方式不变。

### 运行与工程修复

- 修复多层委派的步骤归属、用量统计和取消处理，保留流式调用提前结束时已产生的 Trace 步骤。修复带状态的正则规则在连续检查中漏判的问题。
- 修复多入口构建时页面模板遗漏共享样式的问题，以及分组和侧栏菜单首项的递归查找。
- 补齐根入口与 Nest 入口的运行时导出和类型声明，保留 CommonJS、原生 ESM 与 Express 类型扩展。打包前自动构建，排除本地配置、测试和业务构建产物。
- 框架源码仓库新增 `npm run compat`，用于在临时副本中验证多个应用对同一候选包的兼容性。业务项目无需安装此工具。
