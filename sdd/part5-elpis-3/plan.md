# Part 5 · Elpis 3.0 · 增量方案与审查

[产品决策](product.md) · [规格](spec.md) · [方案](plan.md) · [任务板](tasks.md) · [后续会话](start.md)

## 开工前核对

交接时主仓库为 main，短提交 af9d26a。已有 sdd/README.md 修改和未跟踪的 sdd/part4-harness-integration/，必须保留。实际状态可能有变，先检查再增量编辑。不要重置、清理或覆盖既有工作。

1. 读取根目录 AGENTS.md、sdd/README.md、相关 Part 4 的 spec、plan、tasks 以及联动专项验收记录。旧交接单 elpis-codex-handoff.md 仅说明 2.2 历史。避免将旧 T01 与新 V3-01 混淆。
2. 2.2 仍遵循原有平台独立维护约定。3.0 在主仓库逐步整合原生接口和可复用引擎，保留外部服务边界。后续若需要改长期仓库约定，明确列出差异，保留旧版本维护规则。
3. 优先核对 app/ai/agent/agent-scanner.service.ts、app/ai/skill/skill-scanner.service.ts、app/ai/tool/tool-registry.service.ts、app/modules/project/、app/ai/trace/、app/ai/eval/assertions.ts、app/ai/eval/feedback.ts、app/ai/sandbox/ 及 test/ai/。核实已有注册信息、实际加载时点和公开入口。避免复制扫描逻辑、另建编排器。
4. 只读参考同级 elpis-demo/app/agents/project-assistant.agent.ts 与 app/skills/project-query.skill.ts。样例若使用包内 dist 深路径，避免把这种路径固化为 3.0 的公开协议。

## 2.2 源码审查与决策

起点为本地 main 的 `af9d26a`。审查未发现阻塞 V3-01 的问题。以下取舍限定首次实现，后续工程依然需要单独验收。

| 实际行为 | 风险与取舍 |
| --- | --- |
| [ElpisModule](../../app/elpis.module.ts) 的 Server 和 Job 都装配 AiModule，只有 Server 默认装配 ProjectModule。[StoreModule](../../app/ai/store/store.module.ts) 默认创建存储。 | 只为发现能力而启动整个应用会加载业务模块并初始化存储。采用进程内函数，传统应用只传公开声明，已有上下文可选接入。发现不触发扫描。 |
| [AgentScanner](../../app/ai/agent/agent-scanner.service.ts) 在初始化时加载编译模块并解析 Prompt。[SkillScanner](../../app/ai/skill/skill-scanner.service.ts) 单独加载另一组模块。初始化前的空表与初始化后的空表在旧接口上相同。 | 不转发 Agent 列表、Prompt、完整 Schema 或实例。保留扫描器原有行为，补充扫描完成信号。按当前上下文、精确名称查询。缺失仅指表内没有该名，不能据此推断源码已删除。 |
| [规划器适配](../../app/ai/runtime/langchain/skill-tool.adapter.ts) 跳过缺失的 Skill。[执行器](../../app/ai/tool/executor.service.ts) 区分 Skill 和 Tool。[工具注册表](../../app/ai/tool/tool-registry.service.ts) 独立维护。 | 仅查 Agent 会误报注册，仅查规划结果会丢失断开的引用。由应用在能力侧保留预期 Skill 名，再取当前 Agent 的 skills 和实际 Skill 注册。即使移除 Skill 文件，仍能定位断点。同名 Tool 不能顶替。 |
| [ProjectController.get](../../app/modules/project/project.controller.ts) 用 [GetProjectDto](../../app/modules/project/dto/get-project.dto.ts) 接收 proj_key，返回 [ProjectService.get](../../app/modules/project/project.service.ts) 的完整配置。demo 的 project-query 接收 projKey，自行加载包内服务，只选取五个字段。 | 当前两条路径存在契约和授权边界差异。声明引用已有服务签名。注册仅证明名称存在，不能证明实现一致、可调用或已获授权。V3-02 前须确认旧页面所需字段与兼容策略，本轮不更改 HTTP。 |
| [Trace](../../app/ai/trace/trace.service.ts) 按 runId 记录，已有[执行断言](../../app/ai/eval/assertions.ts)、[反馈审核](../../app/ai/eval/feedback.ts)和[外部执行接口](../../app/ai/sandbox/sandbox.ts)。Part 4 联动只验证了本地受控路径。 | 不按名称猜测历史调用，不新增执行入口或平台。强模型也不能仅靠阅读源码确定当前进程的装配、用户授权或一次运行的业务结果。保留这些证据的边界，省去手填 Agent 清单、二次扫描和推测调用图。 |

## V3-01 实施顺序

1. 锁定基线，先在 2.2 产物验证新增测试失败。测试侧准备可信合成项目，使用已有服务、真实扫描器和带计数的 Skill。缺失场景只改 Skill 的实际注册。
2. 在 Core 按 ID 精确查询，拒绝重复 ID。只复制公开字符串及名称列表，声明由应用维护。用可选的 Nest 适配读取当前注册表，隔离各来源的读取失败。经原 Nest 和根入口增量导出，不要求手动加载包内文件。
3. 用同一离线命令核对正反例和零业务执行。覆盖未初始化、来源不可读、传统入口、旧应用、多个绑定与跨上下文隔离。重新构建，检查专项、全量、归档及包外类型，再更新任务板。仅合回本地 main。

## 首版技术取舍

- 先用已有注册数据和少量显式业务标注生成只读能力视图。优先复用项目现有类型和注册表。无需引入图数据库、向量数据库、模型或新进程。
- 先实现进程内查询和一条可复现的离线命令，再按需要开放正式 CLI、MCP 和 Skills。测试辅助命令与对外稳定命令分开标记。加载业务代码可能有副作用，只在受信样例中启动应用。不要在分析陌生仓库时隐式运行其中的代码。
- 声明的引用、已注册的实现和运行证据分别记录。未取到注册表时应返回未知，只有已检查并确认缺失才报告缺失。第一版允许无运行证据。
- 不强制声明十组字段。业务意图由开发者或经确认的 AI 声明，框架自动补全能确定的事实。只暴露按白名单选取的结构化元数据，不序列化完整 DI 实例或函数。
- 2.2 原有项目、包入口、公开类型、配置、HTTP、SSE、Trace 历史读写与鉴权继续工作。先以可选能力试验，再根据兼容测试设计迁移。暂不修改正式版本号。

## 五项 Harness 的演进

| 引擎 | 优先交付 | 如何证明产生价值 |
| --- | --- | --- |
| RepoMap | 补充装配关系与变更影响范围，关联源码依据 | 识别按名称绑定、条件分支或缺失注册，避免误报不存在的调用 |
| Context | 按任务返回规则、已确认决策与验收入口 | 中文任务能命中相关内容，过期证据可识别。现有 Context Pack 对纯中文分词需回归 |
| Observe | 沿用 runId，关联当前版本、实际调用、子 Agent 与错误 | 从失败记录定位到能力与实现，区分调用失败和回答错误 |
| Eval | 复用已有断言和反馈候选机制，对比同一批案例 | 可检出调用成功但业务结果错误，关键预期由独立证据或人工确认 |
| Sandbox | 复用已授权的注册任务和受限执行接口 | 未授权调用不执行，明确标记受控测试与真实容器验证的差异 |

## V3-02 · 共享执行与验收

起点 `v3.0.0@a26e6d8`。即使模型能力提高 100 倍，当前登录身份能否读取一项业务数据、哪些字段允许返回，仍须由服务端逐次裁定。模型文本不能替代这两项判断。

1. [Dashboard](../../app/pages/dashboard/dashboard.vue) 实际读取 `menu`，旧详情还供多种菜单渲染使用。新摘要入口只在应用样例中装配，保留原控制器。项目列表的五个字段可作为样例的公开上限。样例仅允许公开标量并验证返回项目键，避免嵌套数据随摘要输出。
2. [Skill](../../app/ai/skill/skill.interface.ts) 是扫描得到的对象，通常不在 Nest 容器里。[编排器](../../app/ai/runtime/langgraph/langgraph-orchestrator.service.ts) 已将服务端的 `RunOptions.context` 交给 Skill。复用它传递仅限本次调用者的函数，避免在模块单例维护当前身份。通用 HTTP 接口不接收客户端提供的运行上下文。
3. 提供小型可选绑定函数，沿用 V3-01 的声明，按应用给出的解析、授权、业务读取、结果筛选顺序调用。执行与发现分离。通过已有 Nest 包入口使用 ProjectService 令牌，不在 Skill 中拼接包路径或重建服务。不引入按字符串任意分派的执行接口。
4. 在主仓提供可编译的应用示例。先写回归，在旧版验证缺口，再验证两个入口、配置调整、身份伪造、并发、错误、模型回填、步骤与旧菜单。全量仅在独立副本运行。使用已提交的 demo 源码在临时目录单独复验接入，保留原项目未提交工作。

## V3-03 · CLI 与验证边界

基线 `v3.0.0@7903391`。模型增强后仍需核对当前工作区中真实存在的依据，并按独立标准重新验证。仅从源码猜测装配或读取上次的通过记录都不能提供当前验收结果。

1. V3-02 在 Nest 服务构造时声明能力，直接加载会执行应用代码。将示例的唯一声明移到根目录 `elpis.capabilities.json`，供应用和 CLI 按 ID 读取。沿用 Core 对重复 ID、公开字段和精确匹配的处理，保留原进程内声明方式。
2. CLI 通过 npm 的 `bin` 指向编译产物，仅使用 Node 内置模块和 Core。静态查询与无上下文的程序查询保持一致。不加载 Nest 扫描器或用文件名推测 Skill 已注册。真实注册、授权和执行仍由 V3-02 的应用测试取证。
3. `verify` 检查实现、规则、证据和用例的本地文件，拒绝越界路径与符号链接。只提供本地已声明的 `verify:<id>` npm 脚本参数，不转发命令正文。文件存在、代码符号存在、历史结论有效与本次测试通过分别处理。暂不增设可执行任意命令的入口、MCP 服务或重复的业务 Skill。
4. 先用旧产物跑失败测试，再验证干净环境、归档内命令与真实 npm 安装。对照故障副本，检查断链和业务回归能否分别被发现。全量沿用 V3-02 隔离方案，不碰真实同级应用。
