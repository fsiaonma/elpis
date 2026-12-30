# Part 5 · APP · 应用生态任务板

[Part 5 总览](../README.md) · [规格](spec.md) · [方案](plan.md)

已完成 20/20，按编号顺序推进。下方逐项记录命令、结果、未覆盖项和风险。

| 编号 | 交付 | 验收依据 | 状态 |
| --- | --- | --- | --- |
| APP-01 | 应用基线与工作区审计 | 版本、分支与改动摘要 | 通过 |
| APP-02 | 统一升级规范 | 正式包来源、最低环境、授权与存储 | 通过 |
| APP-03 | 跨应用复验与回退 | 反例、对照和回退命令 | 通过 |
| APP-04 | AI Radar 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-05 | Resume Studio 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-06 | FitRoom 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-07 | Wayplay 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-08 | Careermap 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-09 | Playlab 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-10 | Elpis RAG 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-11 | Elpis Lens 正式版 | 安装、锁、构建和原业务测试 | 通过 |
| APP-12 | 八项业务声明与规则 | 8 个声明与实现可核对 | 通过 |
| APP-13 | 编程助手接手与影响分析 | 严格覆盖、更新和失效反例 | 通过 |
| APP-14 | 业务执行、Trace、Observe 与 Eval | 真实函数、拒绝、错误、修复和落盘 | 通过 |
| APP-15 | 旧 Harness 复核和迁移 | 五项职责与新旧边界 | 通过 |
| APP-16 | 官网 Harness 栏目与交互案例 | 双语交互与旧深链 | 通过 |
| APP-17 | 八个应用网站与 README | 8 个站点与示例入口 | 通过 |
| APP-18 | Applications 架构与能力入口 | 8 个业务与技术说明 | 通过 |
| APP-19 | 独立安装与浏览器回归 | 全新检出、页面与回归 | 通过 |
| APP-20 | 公开 CI、部署与线上验收 | 逐仓检查、部署与实测 | 通过 |

## 验收记录

### APP-01 · 应用基线与工作区审计

[审计结果](audit.md)与 apps.json 记录 8 项本地基线。逐仓检查 Git、清单、锁、安装位置、脚本和发布触发器。8 份新增工作树干净，原工作区差异摘要重算一致。主仓 `npm run build`、`npm test` 460 项通过。线上版本留给 APP-20。

### APP-02 · 统一升级规范

[统一规范](standard.md)。先复现缺少检查器，离线 npm view 无元数据后从官方源核对地址与摘要。`node --test sdd/part5-ai-engineering/apps/verify.test.cjs` 通过，能拒绝链接、旧版、错误来源、摘要和范围版本。对 8 个原始检出运行 verify-elpis.cjs 均按预期拒绝 2.2.0。

### APP-03 · 跨应用复验与回退

[回退与复验](rollback.md)。先检出入口缺失，`node --test sdd/part5-ai-engineering/apps/*.test.cjs` 2 项通过。用 replay.cjs 的 baseline 模式从 8 个提交逐个离线重装，8/8 构建与既有用例通过。Radar 122、Careermap 47、RAG 2、Lens 42（含真实 Chromium）。Demo 旧版无 test，生成 5 张模板。未还原生产数据。

### APP-04 · AI Radar 正式版

elpis-radar 475819f。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build、npm run test 通过。离线生成与 122/122 用例通过，无跳过。真实采集、主题状态写入与付费模型未运行。

### APP-05 · Resume Studio 正式版

elpis-demo d52a8e3。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build:modules、npm run build:prod、npm run test 通过。从 430054e 的已提交差异承接身份、对象授权、SSE 与构建适配，排除 RC 归档及原工作区。先复现项目查询内部路径断言失败，改用公开 ProjectService。3.0 尚未公开 ModelService，保留旧模型加载路径并核对摘要字段和缺失项目。12/12 通过、5 张模板。未对接真实账号、业务库和外部模型，部署前需提供 DEMO_JWT_SECRET 与管理员名单，未配置时不授予管理员权限。

### APP-06 · FitRoom 正式版

elpis-fitroom 1d6e4b3。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build、npm run test:fitroom 通过。2 张生产模板，8 组布局、通行、碰撞、预算与模拟模型编排通过。未执行真实装修和付费接口。

### APP-07 · Wayplay 正式版

elpis-wayplay d9ae834。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build:modules、npm run build:prod、npm run test:engine 通过。2 张模板，约束解析、降雨重排、预算缩减和路线引擎通过。固定路线节省 495 元，未调用真实地图与模型。

### APP-08 · Careermap 正式版

elpis-careermap d218a7c。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build、npm run test:world 通过。改用 @fsiaonma/elpis/nest 的 TraceService。2 张模板，世界与只读分享 47 项通过。node scripts/check-trace.cjs 验证旧记录形状和非法编号零读取。未接入真实模型和用户世界。

### APP-09 · Playlab 正式版

elpis-playlab 685a71b。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build、npm run test:lab 通过。2 张模板，公式、6 个种子、参数修复、模拟 SSE 和离线场景校验通过。使用项目既有验证逻辑，未执行外部输入或付费生成，未把应用自身的校验当成框架 Docker 验收。

### APP-10 · Elpis RAG 正式版

elpis-rag 1fe3830。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build、npm run test 通过。1 张生产模板，固定模型摄取 Job、检索、引用归属与空库/缺库 3/3 通过。仍保留应用已有内部切片、模型解析和测试装配适配器，后续框架版本需复核。未连接生产知识库、Qdrant 与真实模型。

### APP-11 · Elpis Lens 正式版

elpis-lens 6ca26b8。原锁 2.2.0 下 node scripts/verify-elpis.cjs 如期拒绝。更新清单和锁，npm ci --ignore-scripts、node scripts/verify-elpis.cjs、npm run build、npm run test 通过。2 张模板，真实 Chromium 本地页面和模拟策略等 42/42 通过。node scripts/check-trace.cjs 核对本会话读取及越界 runId 零读取。未访问真实目标或付费模型。

### APP-12 · 八项业务声明与规则

radar ce9222b、demo 9f60171、fitroom 12806d3、wayplay a00084a、careermap 1491141、playlab cd3c415、rag 2eadedc、lens 9d2e4be。原 CLI 均报 MANIFEST_NOT_FOUND。用应用内 elpis capability list、show、verify 逐项核对实现、规则、证据、验收引用。npm run verify:business 对合成输入实调业务函数并检查反例，通过。尚未验证运行时注册。八项分别为 radar.rank、resume.owner、fitroom.evaluate、trip.constraints、careermap.share、playlab.repair、rag.chunk、lens.redact。

### APP-13 · 编程助手接手与影响分析

radar 25c66ed、demo 85320e2、fitroom f511cd6、wayplay 3be4550、careermap 35d1da4、playlab 38e6cd2、rag 8bcaafe、lens 1fef0a4。npm run verify:impact 通过。核对真实入口及规则行，重扫声明目录内的直接引用。隔离副本新增调用方后，快速检查仍 matched、严格扫描 stale（退出 3），移除后恢复 matched。别名、包、目录外及间接引用需另查。合计 23 处。初扫 7 项缺口，补齐契约和服务端依赖目录。Lens 原测试动态加载造成严格检查不可用，改用静态依赖，保留原启动入口。npm run build、npm test 42/42 通过。

### APP-14 · 业务执行、Trace、Observe 与 Eval

radar 3f1b5c9、demo c2b8acc、fitroom 8113ada、wayplay 5a1d9d8、careermap db9793e、playlab 1265a99、rag 30325ae、lens 15e05fd。原声明没有可执行的验收 Skill。npm run verify:business 和 npm run verify:impact 通过。scripts/business/replay.cjs 在临时 Job 装配真实 Skill、固定模型和合成对象。核对注册和版本，拒绝时零读取，授权后实调业务，四次 Trace flush 和回读通过。Observe 复核步骤，Eval 区分错误回答与修复（answer-mismatch → passed），错范围、对象、字段、缺取数记录或无审核均不得通过。审核和版本为测试值，不替代线上模型或生产授权。

### APP-15 · 旧 Harness 复核和迁移

只读复核旧五仓实现及当前接入点，见[迁移说明](harness.md)。先复现说明缺失，再完成 npm run build、node --test sdd/part5-ai-engineering/apps/*.test.cjs 4/4、impact、capability-regression、builtin-sandbox、sandbox 专项 47/47、npm test 460/460。确认未登记任务拒绝，不启动旧服务，未做 Docker 实机复验。

### APP-16 · 官网 Harness 栏目与交互案例

先确认新路由缺失。新增中英文 harness-lab、导航和站点地图，用固定摘要对照 Radar 去重前后两次回答及拒绝路径。npm run docs:build、npm run lint、文档专项 45/45、npm test 462/462 通过。Chrome 运行脚本 scripts/website 下 harness、mobile、home、routes 通过，含禁脚本 30 组案例和 40 组布局。补齐英文分项跳转后重验专项和交互。docs/harness 零差异。未发起在线模型或容器任务。

### APP-17 · 八个应用网站与 README

radar 89bfdaf、demo 642ae08、fitroom 6d2ab0f、wayplay 0958253、careermap 8303b74、playlab 92a545b、rag 4b3af8b、lens 81408bb。先复现站点缺少入口。新增双语业务示例、可核对的实现链接和 README 操作步骤。node scripts/check-site.cjs 通过。静态示例不调用用户后端。Radar 空归档 pages:offline 按预期拒绝。以合成归档离线重建，npm test 123/123 通过并确认缓存内容不变。RAG npm run build:demo、node scripts/check-site.cjs dist-demo 通过。

### APP-18 · Applications 架构与能力入口

先复现中英文缺少业务入口。保留 8 个原官网、锚点和预览，新增可展开的调用路径、规则和示例、源码、声明链接。npm run docs:build、npm run lint、文档专项 47/47、npm test 464/464。Chrome gallery、mobile、home 通过。键盘展开双语 16 项，检查 48 个链接控件。外部页面内容待公开部署核对。

### APP-19 · 独立安装与浏览器回归

radar a2255e0、demo 07c83d3、fitroom 78fdd6a、wayplay fb9a40d、careermap a914c16、playlab 652005e、rag edb9d9b、lens 7feef85。APP-17 的应用提交在独立临时目录通过离线 npm ci --ignore-scripts、完整构建、原业务测试、verify:impact、verify:business、站点检查。Chrome 从首页进入业务页，检查 320、390、761、1366 宽度并打开原示例。中央检查器原先错误解析到框架自身，改为从应用清单解析并补缺失入口反例。同步检查器后各仓再跑 npm run verify:elpis 和 node scripts/check-site.cjs 通过。主仓 node --test sdd/part5-ai-engineering/apps/*.test.cjs 6/6。用 npm_config_offline=true node sdd/part5-ai-engineering/apps/replay.cjs 传入各应用名、绝对路径、APP-17 完整提交，8/8 REPLAY OK。Radar 使用合成存档，RAG 使用 dist-demo，未启动生产服务。

### APP-20 · 公开 CI、部署与线上验收

原应用缺少本轮 PR 检查，主站缺少两个交互案例检查。候选提交增加只读工作流并按仓验证。9 个 PR、10 项公开检查、9 个对应提交的 Pages 部署均通过。主站 31/31、应用业务页 8/8 和关联文件 32/32 逐字节一致。线上 Chrome 验证双语、窄屏、应用示例、星空、旧文档及演示。原工作区摘要 8/8 不变。详见[提交、命令、实测和限制](live.md)。
