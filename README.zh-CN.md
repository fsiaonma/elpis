<div align="center">

<img src="./docs/assets/favicon.svg" width="80" height="80" alt="Elpis 标志" />

# Elpis

**面向 AI 编程助手的全栈框架，用于开发和维护传统系统与 AI 应用。**

AI 可以查到业务规则、追踪调用方，并用真实执行记录和独立测试验证改动。<br />
传统业务无需模型密钥。应用可选用 NestJS、Vite、Vue 3 和 LangGraph 业务 Agent。

[![npm 版本](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![npm 下载量](https://img.shields.io/npm/dm/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![GitHub stars](https://img.shields.io/github/stars/fsiaonma/elpis?color=ff9a3d)](https://github.com/fsiaonma/elpis)
[![文档部署](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis/pages.yml?branch=main&label=docs)](https://github.com/fsiaonma/elpis/actions/workflows/pages.yml)
[![许可证：MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-e0234e?logo=nestjs&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-3-4fc08d?logo=vue.js&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-runtime-1c3c3c?logo=langchain&logoColor=white)

[English](./README.md) · **简体中文**

<b><a href="https://fsiaonma.github.io/elpis/">官网与文档</a></b> ·
<a href="#快速开始">快速开始</a> ·
<a href="#elpis-harness">Elpis Harness</a> ·
<a href="#elpis-app">Elpis App</a> ·
<a href="#核心优势">核心优势</a> ·
<a href="#技术方案">技术方案</a> ·
<a href="./CHANGELOG.md">更新日志</a>

</div>

---

## 安装 Elpis 3.0

**Elpis 3.0.0** 在一个包内提供业务规则查询、执行记录和回归验证。以下命令从 [npm](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.0.0) 安装并固定版本。升级前阅读[迁移与回退](./docs/guide/upgrade-3.0.md)。

请在空目录运行以下示例。示例只使用合成库存和固定模型，无需密钥、数据库或 Docker。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
cd stock
../node_modules/.bin/elpis capability show stock.read
node check.js
node agent.js
```

离线安装时，请先按[升级指南](./docs/guide/upgrade-3.0.md)核对 `fsiaonma-elpis-3.0.0.tgz` 的 SHA-512。

普通服务通过 `@fsiaonma/elpis/core` 读取声明、授权并筛选字段。业务 Agent 经 Skill 调用同一实现。第一版在读取被拒和成功时都说“已完成”。第二版依据工具结果回答，示例会核对两轮实际访问、完整数据和回答。查看[库存示例](./examples/stock/README.md)、[AI 接手与验收](./docs/guide/ai-maintenance.md)和[工程基准与限制](./docs/guide/benchmark-3.0.md)。

使用数据库的项目请先在副本验证 Knex 0.19 到 3.3 的迁移，复查查询类型、原生 Promise、事务回滚和连接释放。应用直接导入 Knex 时还要核对自己的依赖及锁文件。

Elpis 3.0 支持按次启动。普通服务可用 `serverStart({ aiRuntime: false })`，报表任务可用 `jobStart('report', { bootstrap: { aiRuntime: false } })`。框架会跳过内置 AI 路由、Agent 与 Skill 扫描、MCP 和闲置存储。旧应用默认开启 AI，安装依赖保持不变。

**从 2.2 升级前**，请为非本地 AI HTTP 配置 `ai.access`，用真实客户端复核回答投影、线程隔离和 Trace 可见性。保留原锁文件并演练回退。AI 运行时已升级到 LangChain 与 LangGraph 1.x、Zod 4。用应用自己的锁文件执行 `npm audit --omit=dev`，在实际网关复验 Chat Completions、工具调用与嵌入。

[48 次单轮合成维护任务](./docs/guide/benchmark-3.0.md)中有 16 次独立验收通过，尚未证实模型能力提升会扩大 Elpis 的增量价值。

## 生态

Elpis 3.0 在 `@fsiaonma/elpis` 中交付以下五项能力。独立 Harness 项目停止维护，保留历史记录。使用框架无需同级仓库或外部 Harness 服务。

### Elpis Harness

- **RepoMap** 从应用指定的源码目录找出哪些文件直接引入一项能力，定位到源行。
- **Context** 在规则、历史决策和测试中核对引文，为当前维护任务提供可复查的位置。
- **Observe** 按运行 ID 找到实际分派的 Skill、子运行、版本和错误。
- **Eval** 用经审核的同一份标准对照两个版本，分别检查执行、返回数据和回答。
- **Sandbox** 内置任务登记、授权取数、容器执行与清理回执。只在显式调用时使用本机 Docker。

在本仓库运行 `npm run build` 后，用 `node dist/cli.js capability snapshot --check` 复核示例，再用 `node dist/cli.js capability impact "调整项目摘要的首页字段" --strict` 重扫该能力的来源。

### Elpis App

- **Resume Studio 智能简历分析**：<https://github.com/fsiaonma/elpis-demo> · [官网](https://fsiaonma.github.io/elpis-demo/) · [演示](https://fsiaonma.github.io/elpis-demo/resume-studio/)
  - 从六个维度分析简历，并给匹配的岗位排序。它也是 Elpis 的示例仓库
- **Elpis RAG 智能知识问答**：<https://github.com/fsiaonma/elpis-rag> · [官网](https://fsiaonma.github.io/elpis-rag/) · [演示](https://fsiaonma.github.io/elpis-rag/demo/)
  - 可自行部署的知识库，回答带引用，支持检索测试
- **Elpis Lens 体验之镜**：<https://github.com/fsiaonma/elpis-lens> · [官网](https://fsiaonma.github.io/elpis-lens/) · [演示](https://fsiaonma.github.io/elpis-lens/demo/)
  - 让 Agent 像用户一样使用你的网页产品，报告卡点和可复现的 bug
- **AI Radar AI 资讯雷达**：<https://github.com/fsiaonma/elpis-radar> · [在线站点](https://fsiaonma.github.io/elpis-radar/)
  - 追踪 AI 资讯，并随证据变化修正对职业趋势的判断
- **FitRoom 小屋沙盘**：<https://github.com/fsiaonma/elpis-fitroom> · [官网](https://fsiaonma.github.io/elpis-fitroom/) · [演示](https://fsiaonma.github.io/elpis-fitroom/demo/)
  - 一句话布置房间，家具按真实尺寸摆放
- **Wayplay 途演行程规划**：<https://github.com/fsiaonma/elpis-wayplay> · [官网](https://fsiaonma.github.io/elpis-wayplay/) · [演示](https://fsiaonma.github.io/elpis-wayplay/demo/)
  - 一句话生成地图上的逐日行程
- **Careermap 职途职业沙盘**：<https://github.com/fsiaonma/elpis-careermap> · [官网](https://fsiaonma.github.io/elpis-careermap/) · [演示](https://fsiaonma.github.io/elpis-careermap/demo/)
  - 在 2.5D 沙盘上预演职业选择
- **Playlab 万物互动实验室**：<https://github.com/fsiaonma/elpis-playlab> · [官网](https://fsiaonma.github.io/elpis-playlab/) · [演示](https://fsiaonma.github.io/elpis-playlab/demo/)
  - 把任意原理变成可以动手玩的讲解

## 快速开始

- Elpis 3.0 应用使用 Node.js 22.12.0 及以上、npm 9 及以上。按仓库锁文件构建框架时，建议选用 22.22.3 起的 Node 22.x 或 24.15.0 起的 Node 24.x。
- 下方在线 Agent 教程需要支持工具调用的模型密钥。传统业务、CLI 和上面的离线示例无需密钥
- 不需要数据库。以下命令适用于 macOS 和 Linux

### 1. 创建项目

```bash
mkdir my-app && cd my-app
npm init -y
npm install @fsiaonma/elpis
npm install -D typescript@6 @types/node@22
```

`tsconfig.json`

```json
{
  "compilerOptions": {
    "rootDir": "app",
    "outDir": "dist",
    "target": "ES2021",
    "module": "commonjs",
    "moduleResolution": "node",
    "ignoreDeprecations": "6.0",
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["app/**/*.ts"]
}
```

### 2. 写一个 Skill 和一个 Agent

Skill 是模型可以调用的函数，参数有明确的结构。`app/skills/order.skill.ts`

```ts
import type { SkillDefinition } from '@fsiaonma/elpis';

const getOrder: SkillDefinition = {
  name: 'get_order',
  description: '按订单号查询订单状态',
  inputSchema: {
    type: 'object',
    properties: { id: { type: 'string' } },
    required: ['id'],
  },
  async execute(input) {
    const { id } = input as { id: string };
    return { id, status: '已发货', eta: '2 天' }; // 在这里查询你自己的数据
  },
};

export default getOrder;
```

Agent 是一段提示词，加上它能使用的能力名称。`app/agents/assistant.agent.ts`

```ts
import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'assistant',
  skills: ['get_order'],
  tools: [],
  prompt: '你是客服助手。回答前先查询真实的订单数据。',
};

export default agent;
```

### 3. 配置并启动

`config/config.default.js`

```js
module.exports = {
  ai: {
    llm: {
      default: 'main',
      models: {
        main: {
          provider: 'openai-compatible',
          baseURL: 'https://api.openai.com/v1', // 可换成任何兼容的服务地址
          model: 'gpt-4o-mini',
          apiKey: process.env.OPENAI_API_KEY,
        },
      },
    },
  },
  // 允许 curl 不带签名调用这个接口，仅供本地试用
  apiSignVerify: { whiteList: ['/api/ai/agent/run'] },
};
```

`server.js`

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  homePage: '/view/dashboard/schema?proj_key=demo&key=product', // 下一节会创建这个页面
});
```

```bash
export OPENAI_API_KEY=your-key
npx tsc && _ENV=local IP=127.0.0.1 node server.js
```

### 4. 问它一个问题

```bash
curl http://127.0.0.1:8080/api/ai/agent/run \
  -H 'Content-Type: application/json' \
  -d '{"agent":"assistant","input":"订单 1024 到哪了？"}'
```

- `data.output`：回答
- `data.steps` 提供公开的执行摘要
- `data.runId` 用于服务端核对运行记录

本地单轮演示只适用于受控环境和公开数据。非本地环境请先[配置 ai.access](./docs/guide/upgrade-3.0.md)，由应用提供登录身份、授权、隔离范围和回答投影。

想实时接收这些步骤，改用 `/api/ai/agent/run/stream`，它通过 SSE 推送。

## 添加一个后台页面

一份配置生成搜索栏、表格和表单。

<img src="./docs/assets/schema-page.zh-CN.png" alt="由下方配置生成的商品管理页，包含搜索、表格和分页" width="100%" />

<sub>由下方代码渲染的真实页面，截图时刚保存了一个新商品。</sub>

<details>
<summary><b>展开代码：一个 model、一个 project、一个 Nest 模块</b></summary>

<br />

描述页面。`model/shop/model.js`

```js
const input = { comType: 'input' };
const number = { comType: 'inputNumber' };

module.exports = {
  model: 'dashboard',
  name: '商城',
  menu: [{
    key: 'product',
    name: '商品管理',
    menuType: 'module',
    moduleType: 'schema',
    schemaConfig: {
      api: '/api/proj/product',
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', label: 'ID', tableOption: { width: 120 } },
          name: {
            type: 'string', label: '名称', maxLength: 40,
            tableOption: {},         // 表格里的一列
            searchOption: input,     // 搜索栏里的一项
            createFormOption: input, // 新增表单里的一项
          },
          price: {
            type: 'number', label: '价格', minimum: 0,
            tableOption: { toFixed: 2 },
            createFormOption: number,
          },
        },
        required: ['name'],
      },
      tableConfig: {
        headerButtons: [{
          label: '新增商品', type: 'primary',
          eventKey: 'showComponent', eventOption: { comName: 'createForm' },
        }],
      },
      componentConfig: { createForm: { title: '新增商品', saveBtnText: '保存' } },
    },
  }],
};
```

创建一个继承它的项目。`model/shop/project/demo.js`

```js
module.exports = { name: '示例商城', homePage: '/schema?proj_key=demo&key=product' };
```

提供数据。Elpis 按文件名自动找到这个模块。`app/modules/product/product.module.ts`

```ts
import { Body, Controller, Get, Module, Post, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';

const products = [
  { id: '1', name: '机械键盘', price: 89 },
  { id: '2', name: 'USB-C 扩展坞', price: 129.5 },
];

@Controller('api/proj/product')
export class ProductController extends BaseController {
  @Get('list')
  list(@Query('name') name = '') {
    const rows = products.filter((item) => item.name.includes(name));
    return this.success(rows, { total: rows.length });
  }

  @Post()
  create(@Body() body: { name: string; price: number }) {
    products.push({ ...body, id: String(products.length + 1) });
    return this.success();
  }
}

@Module({ controllers: [ProductController] })
export class ProductModule {}
```

构建前端。`build.js`

```js
const { frontendBuild } = require('@fsiaonma/elpis');

frontendBuild(process.env._ENV || 'local');
```

</details>

在两个终端里分别运行，然后打开 <http://127.0.0.1:8080>。

```bash
node build.js                              # Vite 开发服务，支持热更新
npx tsc && _ENV=local IP=127.0.0.1 node server.js     # Nest 服务
```

编辑、详情和删除的写法相同。更多：[schema-view 全部选项](https://fsiaonma.github.io/elpis/#frontend/schema-view.md) · [完整项目搭建](https://fsiaonma.github.io/elpis/#guide/quick-start.md)

## 核心优势

既要中后台又要 Agent，通常得拼两套技术栈、部署两次。Elpis 把它们合成一套。

| | 自己拼接 | 使用 Elpis |
|---|---|---|
| **注册** | 逐个引入并装配每个模块 | 文件放进约定目录，启动时自动加载 |
| **后台页面** | 每种资源手写表格和表单 | 字段只声明一次 |
| **多客户** | 每个客户复制一份项目 | 继承 model，只覆盖差异 |
| **业务逻辑** | Agent 跨服务调用 | Agent 与 Nest 服务同进程 |
| **运行过程** | 从日志里拼凑 | 带类型和耗时的步骤，存成 Trace |
| **更换组件** | 重写接入代码 | 改配置，或提供自己的类 |

### 包含的能力

| 领域 | 能力 |
|---|---|
| **服务端** | 模块扫描、参数校验、请求签名、项目隔离、分层配置、一次性任务 |
| **前端** | 配置生成页面、四种菜单、model 与 project 继承、中英文界面 |
| **Agent** | Skill、Tool、MCP、RAG、多轮对话、多 Agent 委派、SSE 流式输出 |
| **质量** | 输入拦截、参数校验、Trace、评测断言、沙箱任务和适配接口 |

## 技术方案

<img src="./docs/assets/architecture.svg" alt="Elpis 整体架构：上层是业务仓库，中间是框架，下层是基础设施" width="100%" />

### 技术选型

| 层 | 选型 | 作用 |
|---|---|---|
| 服务端 | NestJS 12 · Express 5 | 依赖注入、模块、Guard、Pipe、Filter |
| 前端 | Vue 3 · Element Plus · Pinia · Vite 8 | 多页构建与配置驱动的界面 |
| Agent 运行时 | LangGraph · LangChain Core | 计划、执行、观察的状态图 |
| 模型 | 兼容 OpenAI 的接口，或自己的 `LlmProvider` | 对话与工具调用 |
| 校验 | class-validator · Ajv | DTO、表单和工具参数 |
| 存储 | 默认本地文件，可选 MySQL（Knex）和 Qdrant | 业务数据、会话、Trace、向量 |

### Agent 如何运行

<img src="./docs/assets/agent-loop.svg" alt="Agent 运行循环：输入拦截、计划、执行、观察、最终回答" width="100%" />

1. **Guardrail**：调用模型之前先检查输入。
2. **Plan**：把提示词、历史和可用工具发给模型。
3. **Execute**：并行执行模型要求的调用。调用失败时，失败信息也作为结果交回模型。
4. **Observe**：把结果加入上下文，回到 Plan。
5. **Final**：模型不再调用工具，或达到 `maxIterations`（默认 5）时结束。

通过 `invoke_agent` 委派的子 Agent 走同一套循环，带环路检测和深度限制（默认 2）。

### 设计取舍

| 决定 | 好处 | 代价 |
|---|---|---|
| 用约定代替注册 | 加功能就是加文件 | 命名和目录必须遵守规则 |
| 加载编译后的 `dist/` | 生产环境不需要 TypeScript 加载器 | 启动前要先编译 |
| Agent 跑在 Nest 进程内 | 直接使用业务服务，只部署一次 | Agent 和接口共享进程资源 |
| 默认用文件存储 | 没有数据库也能启动 | 部署多个实例前要换成共享存储 |
| 3.0 的 Harness 能力在主项目按需启用 | 普通应用也能离线分析和复核 | 应用需指定源码范围并审核知识依据 |

### 可以替换的部分

| 部分 | 方式 |
|---|---|
| 大模型、向量模型 | 在 `ai.llm` 或 `ai.embedding` 里用 `use` 指定自己的 Provider 类 |
| 会话记忆 | 用 `ai.store.memory.use` 指定 `MemoryStore` 类 |
| 向量库 | `ai.store.vector`：本地文件或 Qdrant |
| 工具 | 在 Nest 服务里调用 `ToolRegistryService.register()`，或接入 MCP 服务 |
| 页面与表单控件 | 在约定路径放文件，见[扩展点总览](https://fsiaonma.github.io/elpis/#frontend/extension.md) |

## 项目结构

```text
my-app/
├── app/
│   ├── modules/     *.module.ts    Nest 模块
│   ├── agents/      *.agent.ts     Agent
│   ├── skills/      *.skill.ts     Skill
│   ├── jobs/        *.job.ts       一次性任务
│   └── pages/       entry.*.js     自定义页面与扩展
├── model/           model.js、project/*.js
├── config/          config.{default,local,beta,prod}.js
├── server.js        serverStart()
└── build.js         frontendBuild()
```

- `_ENV`（`local`、`beta` 或 `production`）决定用哪个文件覆盖 `config.default.js`。
- 不要把 `node_modules`、`dist`、`logs`、`.elpis` 和 `config/config.local.js` 提交到 Git。

## 运行一次性任务

在 CI、定时任务或终端里运行 Agent，不占用端口。`app/jobs/digest.job.ts`

```ts
import type { JobDefinition } from '@fsiaonma/elpis';
import { LangGraphOrchestratorService } from '@fsiaonma/elpis/nest';

const digest: JobDefinition = {
  name: 'digest',
  async run({ get, input, signal }) {
    return get(LangGraphOrchestratorService).run('assistant', input, { signal });
  },
};
export default digest;
```

`job.js`

```js
const { jobStart } = require('@fsiaonma/elpis');

jobStart('digest', { input: '订单 1024 到哪了？', timeoutMs: 60000 })
  .then((result) => console.log(result.output))
  .catch((error) => { console.error(error); process.exitCode = 1; });
```

```bash
npx tsc && node job.js
```

`get` 可以取到任意 Nest Provider。耗时操作要响应 `signal` 才能被取消。详见[一次性任务指南](https://fsiaonma.github.io/elpis/#server/job.md)。

## HTTP 接口

| 接口 | 用途 |
|---|---|
| `POST /api/ai/agent/run` | 运行 Agent 并返回结果 |
| `POST /api/ai/agent/run/stream` | 运行 Agent，推送 `step`、`delta` 和 `done` 事件 |
| `GET /api/ai/trace/:runId` | 按归属和权限查询运行摘要 |
| `GET /api/ai/agent/list` · `GET /api/ai/tool/list` | 列出获准查看的 Agent 和工具名称 |
| `GET /api/project` · `GET /api/project/list` | 读取项目配置 |

路径包含 `/api` 的请求需要签名，页面通过 `$curl` 自动加上。详见[请求链路](https://fsiaonma.github.io/elpis/#server/pipeline.md)。

## 部署到生产环境

```bash
_ENV=production node build.js              # 构建前端
npx tsc && _ENV=production node server.js  # 读取 config/config.prod.js
```

- 服务默认监听 `0.0.0.0:8080`，可用 `PORT` 和 `IP` 修改。
- 前端构建失败时以非零状态退出，CI 可以据此停止部署。

**上线前检查：**

- [ ] 加上登录和权限，可以从[鉴权指南](https://fsiaonma.github.io/elpis/#server/auth.md)里的 Guard 改起。
- [ ] 从 `apiSignVerify.whiteList` 删掉试用时加的接口。
- [ ] API Key 放在环境变量里。
- [ ] 部署多个实例时，把会话和向量换成共享存储。
- [ ] 配置 Guardrail 规则，并开启 `ai.guardrail.validateArguments`。

## 文档

| 开始 | 前端 | 服务端 | Agent |
|---|---|---|---|
| [快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md) | [model 与 project](https://fsiaonma.github.io/elpis/#frontend/model.md) | [Controller](https://fsiaonma.github.io/elpis/#server/controller.md) | [总览](https://fsiaonma.github.io/elpis/#ai/overview.md) |
| [项目结构](https://fsiaonma.github.io/elpis/#guide/structure.md) | [菜单](https://fsiaonma.github.io/elpis/#frontend/menu.md) | [Service](https://fsiaonma.github.io/elpis/#server/service.md) | [MCP](https://fsiaonma.github.io/elpis/#ai/mcp.md) |
| [配置](https://fsiaonma.github.io/elpis/#guide/config.md) | [schema 页面](https://fsiaonma.github.io/elpis/#frontend/schema-view.md) | [参数校验](https://fsiaonma.github.io/elpis/#server/dto.md) | [RAG](https://fsiaonma.github.io/elpis/#ai/rag.md) |
| [开发与部署](https://fsiaonma.github.io/elpis/#guide/dev-deploy.md) | [动态组件](https://fsiaonma.github.io/elpis/#frontend/components.md) | [内置接口](https://fsiaonma.github.io/elpis/#server/builtin-api.md) | [Trace 与 Eval](https://fsiaonma.github.io/elpis/#ai/trace-eval.md) |

从 2.1 升级，请看[更新日志](./CHANGELOG.md)和 [2.2 升级指南](./docs/guide/upgrade-2.2.md)。

## 常见问题

<details>
<summary><b>可以只用 Agent，或者只用中后台吗？</b></summary>

可以。不写 Agent，它就是中后台框架；不写 `model/`，它就是 Agent 服务。
</details>

<details>
<summary><b>支持哪些模型？</b></summary>

任何兼容 OpenAI 接口、支持工具调用的服务，包括 Ollama 这类本地服务。
</details>

<details>
<summary><b>schema 页面会生成后端吗？</b></summary>

不会。它只生成界面，接口由你写成普通的 Nest Controller。
</details>

<details>
<summary><b>必须使用 Harness 的几个项目吗？</b></summary>

不必。Elpis 3.0可独立生成、查询与复核影响记录，也可在应用内完成运行定位和回归对照。
</details>

<details>
<summary><b>Elpis 会隔离 Agent 执行的代码吗？</b></summary>

只有通过 `createSandbox` 显式调用的已登记任务才会进入一次性 Linux 容器。服务端固定程序、限额和授权规则。执行需要本机 Docker 和预先审核的本地镜像，无需其他 Elpis 项目。失败时不会改在宿主机运行。已有 `runInSandbox` 适配器仍可使用。
</details>

## 在 Elpis 3.0查询业务能力

在本仓库构建后从 `node dist/cli.js --help` 开始。安装此版本归档的应用可使用项目内的 `elpis` 命令。在应用根目录运行 `elpis capability list` 按用途找 ID，再用 `elpis capability show <id>` 查询，`elpis capability verify <id>` 核对引用。每条命令输出一个 JSON 对象。

按需在根目录提供 `elpis.capabilities.json` 数组，每项含公开的 `id`、`purpose`、`contract` 和 `implementation`。用 `rules`、`evidence`、`verify` 分别指向本地规则、历史证据和独立用例。核验只检查文件，建议的 `verify:<id>` npm 脚本需审查后单独运行。CLI 不启动应用，也不授予业务权限。

跨模块改动可用 `elpis capability impact "调整项目摘要的首页字段"` 或直接传入能力 ID。可选的 `elpis.impact.json` 补充直接依赖、规则、历史决策和测试位置。快照一致性仅覆盖取证文件。在运行中的应用里给 `queryCapabilityImpact` 传入上下文，可同时核对 Agent 引用和 Skill 注册。用独立部署版本作为 `queryCapability` 或 `queryCapabilityImpact` 的第四个参数，如 `{ expectedRevision: 'inventory-v2' }`，可逐个检查 Skill 的能力 ID、实现引用和版本。`matched` 只证明装配元数据一致，执行和授权仍需另验。

V3-14 本地修订包可用 `elpis capability impact project.query --strict` 一次重扫目标能力。对比 `coverage.recorded` 和 `impact.state`。新增调用方可能使原本一致的记录过期。退出 3 时暂停使用旧位置，检查 `coverage.scan` 和重扫错误。即便通过，别名、间接调用、范围外目录和真实运行仍需另验。见[接手指南](./docs/guide/ai-maintenance.md)。

要生成快照，在对应声明中增加 `"analysis": { "sources": ["src"] }`。把 `src` 换成包含实现和调用方的源码目录。按需在 `analysis.knowledge` 添加 `{ "category": "business_rule", "title": "公开规则", "quote": "规则中的唯一原文" }`。公开标题本身就是来源中唯一的已审核原文时，可省略 `quote`。运行 `elpis capability snapshot`，审查输出后保存为 `elpis.impact.json`。用 `elpis capability snapshot --check` 重新扫描并发现新增调用方。两条命令都不会覆盖已有文件。

应用可在 Skill 上配置 `capability: { definition, revision }`，将公开的能力 ID、实现引用和部署版本写入执行步骤。通过 `observeCapabilityRun` 定位已获准读取的运行，再用 `compareCapabilityRuns` 按同一份经审核的预期检查两个版本。启用[严格业务验收](./docs/guide/ai-maintenance.md)时，`rule.business` 指定目标对象、身份范围和完整回答，`executions` 提供独立的实际访问记录。缺少证据时保留不可判定。仓库内运行 `npm run verify:project.query` 可复现调用成功、回答正确却多返回字段的情况。

## 参与贡献

欢迎提交 Issue 和 Pull Request。改动较大时，请先开 [Issue](https://github.com/fsiaonma/elpis/issues) 商定设计。

```bash
git clone https://github.com/fsiaonma/elpis.git
cd elpis
npm install
npm run build        # 测试读取 dist/，所以要先构建
npm test
npm run lint
```

1. 新建分支，并为改动补上测试。
2. 公开导出、配置、HTTP 和 SSE 格式保持向后兼容。
3. 修改了 `docs/` 时，运行 `npm run docs:build`。
4. 提交信息写成 `type: subject`，例如 `fix: keep trace steps on abort`。

各阶段的设计文档在 [`sdd/`](https://github.com/fsiaonma/elpis/tree/main/sdd)。`npm link` 的用法见[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)。

## 安全

- **请求签名不等于身份认证。** 签名密钥是公开的，请用登录和权限保护数据。
- **Guardrail 只是其中一层。** Skill 和工具仍要自己检查调用者的权限。

发现漏洞时，请开一个 [Issue](https://github.com/fsiaonma/elpis/issues) 索取私下联系方式，不要写漏洞细节。

## 社区

- **提问与反馈：**[GitHub Issues](https://github.com/fsiaonma/elpis/issues)。请附上 Elpis 和 Node.js 版本，以及复现步骤。
- **用 Elpis 做了项目？** 欢迎提 Pull Request，把它加到本页。
- **觉得有用？** 点一个 Star，能帮更多人发现它。

<a href="https://star-history.com/#fsiaonma/elpis&Date">
  <img src="https://api.star-history.com/svg?repos=fsiaonma/elpis&type=Date" alt="fsiaonma/elpis 的 Star 增长曲线" width="600" />
</a>

## 致谢

感谢 [NestJS](https://nestjs.com/)、[Vue](https://vuejs.org/)、[Vite](https://vite.dev/)、[Element Plus](https://element-plus.org/)、[LangGraph](https://github.com/langchain-ai/langgraphjs) 和 [Model Context Protocol](https://modelcontextprotocol.io/) 的维护者。

## 开源协议

本项目采用 [MIT 协议](./LICENSE)，可以商用，需保留版权和许可声明。

Copyright © 2026 哲玄 (fsiaonma)。其他 Elpis 项目的协议以各自仓库为准。
