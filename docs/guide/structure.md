# 项目结构与扫描约定

<picture>
  <source media="(max-width: 700px)" srcset="assets/architecture-compact.svg" width="380" height="934" />
  <img src="assets/architecture.svg" alt="编程助手在开发时核对业务规则、调用方和测试，应用内 Agent 在运行时调用获准的 Skill 或 Tool。" />
</picture>

先看[应用目录](#guide/structure.md#业务仓库推荐结构)，维护框架源码时再看[框架目录](#guide/structure.md#框架仓库结构)。模块、页面和 Agent 有各自的发现规则，业务能力的[执行绑定](#guide/core.md)需要应用显式提供。

## 自动扫描清单

[启动选项](#guide/config.md) `aiRuntime: false` 会跳过下表中的 Agent 和 Skill 扫描，保留业务模块和 Job 发现。每个上下文独立选择，默认开启 AI。

| 位置（编译后） | 文件规则 | 注册为 | 说明 |
| --- | --- | --- | --- |
| `dist/modules/**` | `*.module.js`，导出类名以 `Module` 结尾 | Nest 模块 | 所有业务 Controller / Service 的入口 |
| `dist/jobs/**` | `*.job.js`，`export default` | Job | 仅在 `jobStart` 时扫描，见[一次性任务](#server/job.md) |
| `dist/agents/**` | `*.agent.js`，`export default` | Agent | 见 [Agent](#ai/agent.md) |
| `dist/skills/**` | `*.skill.js`，`export default` | Skill | 见 [Skill](#ai/skill.md) |
| `app/prompts/**` | 任意 | — | 不扫描，由 Agent 通过 `import` 或 `promptFile` 引用 |
| `dist/eval/**` | `*.cases.js` | 评测用例 | 由评测脚本按 `ai.eval.casesGlob` 读取，见 [Trace 与 Eval](#ai/trace-eval.md) |
| `config/` | `config.{default,local,beta,prod}.js` | 配置 | 见 [配置](#guide/config.md) |
| `model/<model>/` | `model.js` + `project/*.js` | 中后台项目 | 见 [model 与 project](#frontend/model.md) |
| `app/pages/**` | `entry.<page>.js` | 前端页面入口 | 见 [页面入口](#frontend/entry.md) |

> 扫描的是 `dist` 下的 JS，不是 `app` 下的 TS。改完 TS 记得 `npm run build:modules`，`npm run dev` 会自动 watch。

## 业务仓库推荐结构

```text
my-app/
├── app/
│   ├── modules/
│   │   ├── product/
│   │   │   ├── dto/
│   │   │   ├── product.controller.ts
│   │   │   ├── product.service.ts
│   │   │   └── product.module.ts
│   │   └── auth/
│   ├── pages/
│   │   ├── project-list/entry.project-list.js
│   │   ├── dashboard/
│   │   │   ├── router.js                          # 扩展 dashboard 路由
│   │   │   └── complex-view/schema-view/components/
│   │   │       └── component-config.js            # 扩展动态组件
│   │   └── widgets/
│   │       ├── schema-form/form-item-config.js    # 扩展表单控件
│   │       ├── schema-search-bar/search-item-config.js
│   │       └── header-container/header-config.js  # 扩展头部区域
│   ├── jobs/
│   ├── agents/
│   ├── skills/
│   ├── prompts/
│   ├── llm-providers/
│   ├── rag/
│   └── eval/
├── config/
├── model/
├── elpis.capabilities.json      # 可选，应用公开的业务能力声明
├── server.js
└── build.js
```

使用 [Capability 声明](#guide/capability-reference.md)时，从含有该文件的目录运行 CLI 或加载声明。它不会随模块扫描自动生效。

## 框架仓库结构

```text
elpis/
├── app/
│   ├── main.ts              # Nest bootstrap：全局 Pipe / Guard / Interceptor / Filter
│   ├── elpis.module.ts      # 扫描业务模块并按需装配 AI 运行时
│   ├── app.module.ts        # 组合配置、运行模式和框架模块
│   ├── common/              # BaseController、DTO、全局中间层
│   ├── config/              # ConfigService
│   ├── extend/              # DatabaseProvider、LoggerProvider
│   ├── modules/             # 内置 project / view 模块
│   ├── job/                 # 一次性任务扫描与执行
│   ├── capability/          # 3.0 业务能力定义、授权执行、引用核对与影响分析
│   ├── cli.ts               # 3.0 离线查询与快照命令
│   ├── nest-public.ts       # 后端公开接口与类型
│   ├── ai/                  # Agent 运行时（llm/agent/skill/tool/mcp/rag/memory/...）
│   ├── pages/               # 前端通用页面与 widgets
│   ├── public/              # 随包静态文件
│   ├── view/                # 服务端页面模板
│   ├── types/               # 类型扩展
│   └── vite/                # 前端构建（dev / prod）
├── config/config.default.js # 框架默认配置
├── model/index.js           # model / project 解析与继承
├── index.js                 # serverStart / jobStart / frontendBuild
└── nest.js                  # @fsiaonma/elpis/nest 公共导出
```

### 从仓库根目录找文件

| 目的 | 位置与维护约定 |
| --- | --- |
| 核对公开入口 | `index.js`、`nest.js` 和同名 `.d.ts` 对应包根入口和 `/nest`。`/core` 和 CLI 的构建路径由 `package.json` 声明。 |
| 复验一项业务 | 根目录 `elpis.capabilities.json` 和 `elpis.impact.json` 是 `project.query` 的声明与影响快照。按[接手指南](#guide/ai-maintenance.md)先复核再更新。 |
| 找可运行示例 | `examples/stock/` 随包安装。`examples/project-query/` 用于源码回归。`examples/harness-integration/` 和 `docs/harness/` 只保留 2.2 演示。 |
| 测试与复验 | `test/` 读取编译结果。先执行 `npm run build`，再执行 `npm test`。`scripts/` 包含发布验证、实机检查和历史对照脚本，使用前确认环境和权限。 |
| 更新官网与开发记录 | `docs/` 保存站点源文件。更新页面或根目录 `CHANGELOG.md` 后执行 `npm run docs:build`，同步提交 `docs.bundle.js` 和 `index.html`。按阶段查 [SDD 索引](https://github.com/fsiaonma/elpis/tree/main/sdd)。 |
| 区分本机构建产物 | `node_modules/`、`dist/`、`app/public/dist/`、`outputs/` 和 `*.tsbuildinfo` 不入库。`outputs/` 可能包含发布原件与验收数据，请单独保全。 |

### 3.0 的能力模块

`app/capability/` 是框架内部目录。业务应用沿用现有 Controller、Service 和 Skill。使用离线命令时，在业务仓库根目录提供 `elpis.capabilities.json`。应用代码通过下方的公开入口导入能力接口。

| 维护任务 | 框架源码位置 |
| --- | --- |
| 核对能力声明、查询条件和公开字段 | `capability/definition.ts`、`capability/manifest.ts` |
| 检查输入解析、调用者授权、执行与返回字段 | `capability/execution.ts` |
| 检查引用文件、影响范围和快照状态 | `capability/files.ts`、`capability/impact.ts` |
| 取证直接导入、定位引文、重新生成快照 | `capability/repomap.ts`、`capability/analysis.ts`、`capability/evidence.ts` |
| 核对已启动应用中的 Agent 引用和 Skill 注册 | `ai/capability-bindings.ts` |

以上路径相对框架的 `app/`。CLI 直接调用静态查询，生成源码证据时才加载解析器。实际注册情况由 AI 适配器读取现有应用上下文。离线结果不能证明某个 Skill 已注册或用户已获授权。

## 公共导出

在 3.0 中，普通业务可从 `@fsiaonma/elpis/core` 导入 `loadCapabilityDefinition`、`bindCapability` 与 `CapabilityError`。该入口只加载能力声明和执行模块。使用真实注册状态或运行记录时再选择完整入口。详见[按需安装](#guide/upgrade-3.0.md)。

根入口提供启动函数，并转出 `@fsiaonma/elpis/nest` 的公开值和类型。已有项目可继续从 `/nest` 导入服务和注入令牌，两处指向同一实现。Express 请求扩展按[控制器指南](#server/controller.md)单独引入。

```ts
// 服务端运行时
import {
  BaseController,
  ConfigService,
  DatabaseProvider,
  ExtendModule,
  RagModule,
  RetrieverService,
  createFeedbackCandidates,
  confirmedFeedbackCases,
  createSandbox, // 3.0
  runInSandbox,
  SandboxError,
  runAssertions,
  stepsCalled,
  stepsSucceeded,
} from '@fsiaonma/elpis/nest';

// 类型
import type {
  JobContext,
  JobDefinition,
  JobOptions,
  AgentDefinition,
  SkillDefinition,
  SkillContext,
  LlmProvider,
  LlmMessage,
  LlmChatOptions,
  EmbeddingProvider,
  RunResult,
  TraceRun,
  MemoryStore,
  ThreadCheckpoint,
  RunFeedback,
  FeedbackCandidate,
  FeedbackReview,
  SandboxAdapter,
  SandboxRequest,
  SandboxOptions,
  SandboxTask,
  SandboxCall,
  SandboxReceipt,
  SandboxResult,
  SandboxTaskCode,
  SandboxDockerOptions,
  Step,
  AgentStreamEvent,
} from '@fsiaonma/elpis';
```

```js
// 启动与构建
const { serverStart, jobStart, frontendBuild } = require('@fsiaonma/elpis');
```
