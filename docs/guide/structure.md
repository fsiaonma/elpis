# 项目结构与扫描约定

<img src="assets/architecture.svg" alt="Elpis 整体架构" />

Elpis 的核心思想是**约定优于配置**：业务仓库按目录与文件名约定放代码，框架启动时自动扫描注册，不需要写任何注册代码。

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
├── server.js
└── build.js
```

## 框架仓库结构

```text
elpis/
├── app/
│   ├── main.ts              # Nest bootstrap：全局 Pipe / Guard / Interceptor / Filter
│   ├── app.module.ts        # 动态加载业务模块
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
│   └── vite/                # 前端构建（dev / prod）
├── config/config.default.js # 框架默认配置
├── model/index.js           # model / project 解析与继承
├── index.js                 # serverStart / jobStart / frontendBuild
└── nest.js                  # @fsiaonma/elpis/nest 公共导出
```

### 3.0 开发分支的能力模块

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

在 3.0 候选版中，普通业务可从 `@fsiaonma/elpis/core` 导入 `loadCapabilityDefinition`、`bindCapability` 与 `CapabilityError`。该入口只加载能力声明和执行模块。使用真实注册状态或运行记录时再选择完整入口。详见[按需安装](#guide/upgrade-3.0.md)。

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
  createSandbox, // 3.0 开发分支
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
