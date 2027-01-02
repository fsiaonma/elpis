# 从 3.0.0 或 2.2.0 升级到 3.1.1

**3.1.1 通过单个 `@fsiaonma/elpis` 包交付。** RepoMap、Context、Observe、Eval 和 Sandbox 仍为内置能力。起步模板和四个 Codex Skill 由开发者选择使用。旧项目保留原配置，不需要重新生成。

## 从 3.1.0 升级

3.1.1 移除了 npm 包中的库存应用和示例专用脚本。已有业务项目沿用原代码、声明和测试，升级前保存锁文件。旧演示若直接引用 `starter/delivery.cjs` 或 `examples/stock`，保留原锁以运行历史练习。自己的业务可在应用中实现 `elpis.delivery.cjs`，再按实际能力 ID 验证。恢复时还原原来的清单与锁文件并执行 `npm ci`。

## 从 3.0.0 升级

1. 保存当前源码、配置、package.json、锁文件、构建与数据备份。在副本中安装，运行原应用测试并核对 HTTP、SSE、Job 和授权边界。若应用直接使用 `superagent` 或 `generate-password`，请自行声明依赖。
2. 在空目录试用 `starter/start.cjs` 或把所需 Skill 安装到项目。执行写入前先预览，保留既有 AGENTS.md 和业务规则。见[开发指南](https://github.com/fsiaonma/elpis/blob/main/DEVELOPMENT.md)。
3. 仅在允许留存执行记录时启用 `ai.store.trace.mode = 'summary'`。先用合成请求检查运行号、业务步骤与保存内容。旧记录不会自动脱敏。
4. 回退到 3.0.0 前停止新写入并保存增量。旧版本会忽略摘要选项，可能保存原文。先恢复获准的旧版留存策略和原配置，移除对新增接口的依赖，再恢复原代码、清单与锁，运行 `npm ci` 并复测。数据恢复另行核对备份与增量，不能覆盖新记录。

仅回退到 3.0.0 时，核对旧归档摘要 `sha512-NhUyRGwgxxNjacjYIQH9z+yP+zODzCkn1PReWbopBBJdcNjjNwlu9ZdAAY+CK8jCPxHSY+dIcbQSvOHqaGV8iw==`。若与已核准的应用锁不一致，停止安装并核查来源。

## 从 npm 安装

从 2.2.0 升级还要核对下方兼容性清单。先保存原始锁、配置、数据备份和可运行构建。

```sh
npm view @fsiaonma/elpis@3.1.1 dist.integrity --registry=https://registry.npmjs.org/
npm install --save-exact @fsiaonma/elpis@3.1.1
npm ls @fsiaonma/elpis
```

核对实际安装路径、应用锁的 `resolved` 与 `integrity`。将 npm 的 `dist.integrity` 与 [3.1.1 归档记录](https://github.com/fsiaonma/elpis/blob/main/sdd/part5-ai-engineering/release/v3-1-1.json) 登记的 SHA-512 对照。

3.1 的应用最低版本为 Node.js 22.12.0。生产锁中 `file-type` 已要求 Node 22，Vite 在 Node 22 上要求至少 22.12.0。使用 Rolldown 的可选 WASM 绑定时另查其版本要求。框架开发工具要求更高的补丁版本，建议使用 22.22.3 起的 Node 22.x 或 24.15.0 起的 Node 24.x。复验使用 npm 10.9.4。先在目标平台检查应用锁及引擎限制。

## 发布前试装

应用上线前如需用归档在独立环境试装，可从 npm 取得固定版本。在空目录运行以下命令，先将输出的 SHA-512 与正式版本登记值核对，一致后再继续。已安装该版本的应用可直接执行下方的版本检查和库存示例。

```sh
npm pack @fsiaonma/elpis@3.1.1 --ignore-scripts
node -e "const b=require('node:fs').readFileSync('fsiaonma-elpis-3.1.1.tgz'); console.log('sha512-'+require('node:crypto').createHash('sha512').update(b).digest('base64'))"
```

```sh
npm init -y
npm install --save-exact ./fsiaonma-elpis-3.1.1.tgz
```

以下是可选的仓库示例复验，要求已审查的源码位于 `../elpis`，请在独立的空练习目录运行。已有业务使用自己的测试即可。

```sh
node -p "require('./node_modules/@fsiaonma/elpis/package.json').version"
cp -R ../elpis/examples/stock ./stock
cd stock
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability verify stock.read
node check.js
node agent.js
```

版本应为 `3.1.1`。库存检查输出 `stock.read OK`。Agent 第一版两次回答都说完成，实际执行为 `stock.read failed -> succeeded`。3.0 还输出 `stock.read answer-mismatch -> passed (fixed)`，核对两个版本的授权读取及完整回答。示例在临时应用里使用固定模型，关闭后清理临时数据。

3.0 的[严格业务验收](./ai-maintenance.md)需要重新审核完整判据，并从受信业务审计提供实际访问记录。应用可继续读取旧 Trace、旧审核和片段断言。仅更换依赖不会自动取得严格验收证据，旧记录也不会被回填。若曾使用本地开发包，请核对安装来源和上文的正式版完整性摘要。

<span id="v3-12-迁移前检查"></span>

## 迁移前检查 AI 接口授权

**内置 AI HTTP 权限收紧。** 保留签名 Guard，另在应用配置中提供 `ai.access(req)`。非本地缺少策略时，运行及列表返回 `40301`，Trace 返回 `40401`。仅 `_ENV=local` 且省略策略时保留隔离的单轮演示，不接受历史线程或 HTTP Trace 查询。本地演示仍可运行已有 Agent 及其工具，请限制在本机测试数据中使用。

1. 由登录中间件验证身份，返回 `{ scope, context, authorize, present }` 或拒绝。范围区分租户、用户和权限版本。动作逐项明确返回 `true`，回答按应用规则投影。详细示例见[线上接入指南](https://fsiaonma.github.io/elpis/#ai/api.md)。内置运行接口只读取请求的 `agent`、`input`、`threadId`。
2. 用不同身份试同一线程和运行 ID。新范围与 Agent 对应独立会话，原无归属的线程不自动迁入。历史文件供受信服务端核验。自定义 Controller 与 Job 仍需自己核准访问。服务端直接调用编排器原用法可用，也可显式传入 `access`。
3. 客户端保留 `step`、`delta`、`done` 处理。改用列表名称、步骤摘要和投影后的回答，移除对原始参数、结果、提示词和异常文本的依赖。完整记录只由受信服务端读取，使用公开的 `TraceService.status(runId)` 或 `await traces.flush(runId)` 确认最终写入。核对库存示例 `stock.read trace saved`。
4. 旧 `ai.store.trace` 路径字符串继续有效。接入替换存储时用 `{ use: MyTraceStore }`，确保幂等保存、保留归属字段、响应取消并自测故障恢复。生产前检查默认每次读写 5 秒、单份快照 16 MiB、读写各 64 项并发是否合适。旧文件及新范围需要分别备份，回退时不要将完整记录暴露给旧公网接口。

<span id="v3-19-连接与存储检查"></span>

### 连接与存储检查

- 校准服务器和调用端时钟。签名时间使用十进制毫秒，过去和未来允许偏差均为 10 分钟。请核实代理允许转发 `s_t` 和 `s_sign`。签名无法证明用户身份或防止窗口内重复提交。
- 检查应用 Guard 的拒绝和重定向。直接抛出的 403 会结束为 HTTP 403 与固定业务码 `40301`。需要页面跳转时由应用设置可信 Location。已发送的响应不重写。内置 AI 运行的业务拒绝仍按原协议返回。
- 从真实客户端分别检查直连和代理。SSE 开始前可能收到普通 JSON，请先核对类型。结束时只认完整的 `done` 和其中的 `success`。缺少终态时先查业务操作和受权的 Trace，避免自动重复写入。检查代理缓冲、断连传递、空闲时限和个性化响应缓存。
- 模拟会话写入失败及 Trace 写入失败。前者不交付成功回答，后者需另查保存回执。默认文件存储需要在目标目录创建临时文件和改名的权限。自定义存储、跨进程并发、故障恢复由应用另验。

<span id="v3-13-可选启动方式"></span>

## 选择是否启动内置 AI

传统系统可以保留同一个安装包和业务代码，按入口决定是否启动内置 AI 运行时。请用 3.0.0 正式版验证以下启动选项。

| 入口 | 启动方式 | 效果 |
| --- | --- | --- |
| 普通 Web | `serverStart({ aiRuntime: false })` | 保留页面、业务路由、项目服务、签名校验和原有回退 |
| 普通 Job | `jobStart('report', { bootstrap: { aiRuntime: false } })` | 保留业务模块、任务扫描和上下文清理 |
| 使用内置 Agent 的入口 | 省略该选项或传布尔值 `true` | 沿用默认装配和上文的权限要求 |

1. 先排查业务启动代码、控制器和任务是否依赖内置编排器、扫描器、工具或 Trace 服务。关闭后这些服务不可用。检查启动 Promise 的拒绝分支，关闭模式下 Nest 的初始化错误会交给调用方处理。开关必须是布尔值，在配置文件、请求或任务输入里设置无效。
2. 用全新目录核对业务接口、授权、页面与 Job 结果。普通启动不会扫描 Agent 或 Skill、连接 MCP 或创建 Memory、Trace、Vector 目录。已有文件保留。内置 AI 路由未注册，未知 GET 仍可能受签名校验或页面重定向影响，不能只凭 HTTP 状态码判定。注册信息不可查时按未知处理。
3. 有独立检索需求的业务可显式导入 `RagModule`，继续使用原嵌入配置和向量存储。原先借此间接使用记忆或 Trace 的代码应检查实际依赖。启动选项只控制框架的默认装配，业务自身的导入、配置代码、外部连接和授权由应用负责。
4. 回退时移除选项并重新启动，复验原 Agent、存储及权限。依赖清单和安装成本保持原范围。全新进程中普通启动可避免加载 LangChain、LangGraph 和 OpenAI，根入口仍提供公开的 Nest 类。已经启动过 AI 的进程会保留模块缓存。

<span id="v3-14-复核调用方"></span>

## 复核调用方

1. 旧 v1 快照可继续读取。升级后先在应用根目录执行 `elpis capability impact stock.read --strict`，将 ID 换成目标能力。保留原命令可快速核对已记录文件。严格查询需要传入完整声明或使用已配置 `analysis.sources` 的 CLI。
2. 路径明确的 `import('./stock')`、类型引用和无插值模板也会进入直接引用证据。原来漏收的调用方可能使记录变为 `stale`。检查调用方、资料位置、公开标题和业务含义，再决定是否采用新快照。版本号相同的旧包可能不识别新参数。
3. 退出 3 时先查 `coverage.rescan`、`coverage.error` 及 `coverage.scan`。动态目标、无法解析的相对路径、未覆盖的声明文件入口都需要复核。不要为了通过检查而缩小授权目录或删除依据。别名、间接调用与运行权限仍需独立核验。见[操作指南](./ai-maintenance.md)。

## 按需安装

| 场景 | 选择 | 运行条件 |
| --- | --- | --- |
| 只给编程助手和 CI 查代码 | 在应用副本执行 `npm install -D --save-exact @fsiaonma/elpis@3.1.1` | 使用 `./node_modules/.bin/elpis`。仅作为开发依赖时，生产执行 `npm ci --omit=dev` 可以省去整个包 |
| 传统业务要执行能力 | 作为生产依赖安装，从 `@fsiaonma/elpis/core` 导入 | 只加载声明和授权实现。无模型、Nest 上下文或 Docker 要求 |
| Web、Job 或业务 Agent | 保留包根入口和 `@fsiaonma/elpis/nest` | 沿用服务端配置和 Guard。接入真实模型才需要相应凭据 |
| 影响分析、运行复核、受控任务 | 同一安装中按需调用 | RepoMap 和 Context 需要显式声明范围，Observe 和 Eval 需要获准的记录。只有内置 Sandbox 执行需要本机 Docker 与审核镜像 |

只有一个 npm 包。轻量入口改变加载范围，安装时仍会解析框架的生产依赖。不要把运行时需要的包移到 devDependencies。只要使用了本地 tgz，重新安装时就要保留可解析的归档路径，不能把个人临时路径写入共享部署配置。

## 兼容性清单

先在副本验证原有应用，再为一项业务增量接入能力。可用 `npm ls @fsiaonma/elpis` 排查多个版本或旧链接。

2.2.0 锁定了 `axios@0.19.2`。3.0 升级了 Axios、Vite、Nest、Express、mysql2 和 Moment。框架的 `curl` 保留数组重复键、JSON 对象查询值和签名头。如果应用直接引用 Axios，请按自己锁定的版本复查序列化、上传、拦截器及错误处理。

框架不再间接提供 `nodemon`、`echarts` 和 `node-schedule`。先检查应用脚本及导入，若有使用，请在应用中直接声明所需版本。热重载工具放在开发依赖，业务运行所需的包留在生产依赖。重新生成并审查应用锁文件，在干净副本执行 `npm ci`、应用测试、生产构建和 `npm audit --omit=dev`。

### AI 依赖迁移

3.0.0 的仓库锁使用 `@langchain/core@1.5.7`、`@langchain/langgraph@1.8.2`、`@langchain/openai@1.9.1`、`openai@7.82.1`、`langsmith@0.16.2` 和 `zod@4.6.7`。应用单独安装时会按自己的约束解析版本。直接引入这些库的应用请显式声明依赖，复查 Zod 类型、消息结构与插件的对等版本。保留旧锁和构建以便回退。

1. 在应用副本运行 `npm ls @langchain/core @langchain/langgraph @langchain/openai openai langsmith zod uuid --all` 和 `npm audit --omit=dev`，确认实际版本和重复依赖。若存在对等冲突，先核对应用使用的扩展。不要跳过类型检查或强制覆盖依赖。
2. 保留 `ai.llm`、`ai.embedding` 及自定义 `use` 配置。`openai-compatible` 在服务根地址下使用 `/chat/completions` 和 `/embeddings`，聊天不按模型名自动切换到 `/responses`。在获准的网关用合成输入检查模型别名、调用 ID、非法参数拒绝、用量、取消与向量顺序。仅支持 Responses 的服务需要应用另行适配。
3. 备份 Elpis 会话与 Trace。在副本用同一线程做一次升级、续写和回退，核对父子委派、权限和既有记录。框架内置文件存储的结果不能代替对自定义 Store 的验证。若应用开启 LangSmith 等远端跟踪，请单独审核数据出境、脱敏和保留策略。升级依赖不会自动批准上传。

### 数据库迁移

2.2.0 锁定的 Knex 0.19.5 处于 [GHSA-4jv9-3563-23j3](https://github.com/advisories/GHSA-4jv9-3563-23j3) 的影响范围。3.0.0 按仓库锁验证 `knex@3.3.0` 与 `mysql2@3.27.0`。应用的实际安装以自身锁文件为准。升级前保留原始锁、配置、构建和数据备份。在隔离副本执行 `npm ls knex mysql2 --all` 与 `npm audit --omit=dev`，排查应用自行安装的旧版和重复版本。

- 继续使用原有 `db` 配置与 `DatabaseProvider.db`，未配置时为 `undefined`。仅使用框架提供的 mysql2 连接无需再安装驱动。应用直接导入的驱动或 Knex 要自行声明。业务 TypeScript 若直接使用旧的 `knex.Config`，请改为 `import type { Knex } from 'knex'` 和 `Knex.Config`。
- 如果 `.modify()` 报 TS2345，先检查筛选回调里的 `where` 或 `andWhere` 是否声明为接受任意 `unknown[]`。优先让 TypeScript 推断构造器类型，或仅声明实际调用的参数组合。复核后续 `.first()` 和 `.orderBy()` 的返回类型。
- [上游变更记录](https://knexjs.org/changelog.html)列出了跨版本差异。查询使用原生 Promise，依赖 Bluebird 的 `.map()`、`.spread()` 等调用要先等待结果再处理。使用迁移器或支持 `RETURNING` 的数据库时核对对象返回结构。其他驱动、连接池扩展、原始 SQL 和插件须独立测试。
- 权限、租户、表名与可见列由业务服务端决定。校验输入类型，值通过参数绑定传递。先用同名不同租户的记录核对读取、写入影响行数、事务提交和异常回滚。验证受限账号不能执行未授权操作，服务和 Job 结束后核实连接已关闭。升级框架不会改写应用的查询或自动迁移数据。

| 检查 | 原有行为和迁移步骤 | 停止条件 |
| --- | --- | --- |
| 入口与类型 | 保留根、Nest 和 `/types/express`。先跑应用原有 tsc、前端生产构建、Job 测试 | 导出丢失、类型冲突、模板或资源缺失 |
| 配置与请求 | 复核签名、登录与新增的 `ai.access`。HTTP / SSE 保留外层结构，客户端需适配步骤摘要和投影后的回答。复验未登录、拒绝和允许三条路径 | 拒绝时发生业务读取、返回额外字段、事件顺序错误 |
| 历史数据 | 备份会话与 Trace。用同一线程验证续写，用旧步骤跑原断言。旧记录没有能力标记时保留未知 | 旧数据不可读、出现跨用户结果或缺失历史 |
| 能力和命令 | 原应用可不放声明。接入时按应用根目录调整实现、规则和测试路径，部署携带声明。先检查是否已存在同名 `elpis` 命令 | 误用其他 CLI、引用过期、运行时绑定缺失或身份来自模型 |
| 适配器 | 旧 `runInSandbox` 保持可用。启用 `createSandbox` 前审核任务、输入权限、镜像和限额 | 未能确认容器回收时停止新任务，交由运维核查，禁止宿主回退 |

新授权边界仅保护接入同一绑定的路径，旧路由仍需独立验收。身份应由服务端从可信登录信息取得。只向模型返回明确允许的字段。未经审核不转换旧 Trace 或覆盖既有存储。

## 回退

1. 停止引入新版本流量，处理在途运行并核对容器回执。保留失败记录和可审计的当前数据副本。
2. 将应用代码、配置、构建输入、`package.json` 与 `package-lock.json` 一起恢复到已验证的 2.2.0 版本。移除对 `/core`、新命令及新导出的依赖。按原流程 `npm ci` 和构建，再切回原有产物。单独换包无法回退依赖新接口的应用。
3. 复查版本、登录、授权拒绝、正常查询、旧会话续写及 SSE 终态。新字段缺失时保持未知。若应用另做了数据迁移，按业务备份与增量核对方案恢复，避免覆盖升级后的新写入。

在框架源码根目录有两版所需 npm 缓存时，运行以下命令可离线演练开发依赖省略、实际升级和原锁文件回退。该命令只在临时目录操作，使用合成会话。它不会验证生产数据库或第三方服务。

```sh
npm run verify:release -- outputs/fsiaonma-elpis-3.1.1.tgz
```

继续查看 [AI 接手指南](./ai-maintenance.md)和[工程基准](./benchmark-3.0.md)。
