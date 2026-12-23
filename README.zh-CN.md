# Elpis

**一个框架，同时做中后台和在里面干活的 AI Agent。** 服务端是 NestJS，前端是 Vite + Vue 3 + Element Plus，Agent 运行时基于 LangGraph，和服务跑在同一个进程里。业务仓库只放模块、配置和 Agent，启动、扫描、构建、运行都交给 Elpis。

[English](./README.md) | 简体中文

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis.svg)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![license](https://img.shields.io/npm/l/@fsiaonma/elpis.svg)](./LICENSE)

**文档：**<https://fsiaonma.github.io/elpis/>。首页有 12 张图，讲整体架构、请求链路、页面渲染和 Agent 运行循环。

**2.2.0** 新增工具调用断言、可选的执行前参数校验和可替换的会话存储。已有项目可查阅[更新日志](./CHANGELOG.md)和[升级指南](./docs/guide/upgrade-2.2.md)，了解本地试装、兼容性检查和回退步骤。

## 为什么是 Elpis

中后台框架给你表格和表单，Agent 框架给你模型循环。一个两样都要的产品，往往得把两套技术栈、两份配置、两次部署拼在一起。Elpis 把它们放进同一个框架：

1. **不用写注册代码。** 文件按约定的目录和文件名放好，启动时自动加载：Nest 模块、Agent、Skill、页面入口、配置都是这样。
2. **一个页面就是一份配置。** 一份 `schemaConfig` 生成搜索栏、分页表格、新增和编辑表单、详情面板和删除。字段只声明一次，并写明它出现在其中哪几处。
3. **Agent 和你的服务跑在一起。** Skill 就是业务仓库里的一个函数，能调用 Controller 用的同一批服务。每次运行都逐步记录下来。

## 包含什么

![Elpis 整体架构](https://fsiaonma.github.io/elpis/assets/architecture.svg)

| 层 | 你写什么 | Elpis 做什么 |
|---|---|---|
| 服务端 | `app/modules/` 里的 Nest 模块 | 扫描并挂载模块、校验入参、校验请求签名、统一错误返回格式、读取分层配置 |
| 一次性任务 | `app/jobs/**/*.job.ts` | 按名称执行一次任务，复用业务服务、Agent 和 Skill，完成后关闭 Nest 上下文。全程无需监听端口 |
| 前端 | `model/` 配置；配置不够用时在 `app/pages/` 写页面 | 用 Vite 构建（带热更新的开发服务，或生产构建）、渲染菜单和 schema 页面，并留出五个扩展点接入你自己的组件 |
| Agent | `app/agents/*.agent.ts`、`app/skills/*.skill.ts` | 运行「计划、执行、观测」循环；工具、MCP 服务、知识库检索、多轮对话、委派其他 Agent、输入拦截、Trace |

### 服务端

- 业务模块从 `dist/modules/**/*.module.js` 扫描得到，不需要维护清单。
- 全局的参数校验、异常过滤、签名校验和项目标识拦截已经配好。
- 配置按顺序合并：框架默认配置、业务的 `config.default.js`，再按 `_ENV` 取 `config.{local|beta|prod}.js`。

### 一次性任务

用 GitHub Actions 或终端触发一次任务。将 `app/jobs/digest.job.ts` 随业务模块一起编译到 `dist/jobs/digest.job.js`。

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

在业务仓库根目录运行以下 CommonJS 脚本。示例依赖已配置的 `assistant` Agent 和模型。

```js
const { jobStart } = require('@fsiaonma/elpis');

jobStart('digest', { input: '总结以下版本说明…', timeoutMs: 60000 })
  .then(result => console.log(result.output))
  .catch(error => { console.error(error); process.exitCode = 1; });
```

Elpis 在关闭上下文后返回 `run` 的结果。执行失败、超时或取消时 Promise 会拒绝。可通过 `signal` 传入外部取消信号。超时只计算处理函数的执行时间，耗时操作要接收并响应 `signal`。详见[一次性任务指南](https://fsiaonma.github.io/elpis/#server/job.md)。

### 前端

- **model** 描述一类系统（菜单、页面、字段）；**project** 继承一个 model，可以覆盖或追加。一套代码服务多个项目。
- 菜单项有四种：`schema`（由配置生成的页面）、`iframe`、`custom`（你自己的 Vue 页面）、`sider`（二级菜单）。
- dashboard 内置中文和英文两套界面文案，通过 `serverStart` 的 `locale` 选择。

### Agent

- **Skill 与工具：**你自己的函数、在 Nest 服务里注册的工具，以及通过 stdio 或 HTTP 接入的 MCP 服务提供的工具。
- **知识库检索：**切片、向量化和向量库（本地文件存储，或 Qdrant）。
- **多轮与多 Agent：**用 `threadId` 区分对话；一个 Agent 可以通过 `invoke_agent` 委派另一个，有深度限制和环路检测。
- **看得见过程：**七类步骤（`plan`、`skill`、`tool`、`observe`、`final`、`guardrail`、`delegation`），发生时通过 SSE 推送，并存成 Trace，可按运行 id 查询。框架导出了断言函数，用于回归评测。
- **反馈纠错**可按 `runId` 关联 Trace，生成脱敏、去重的候选用例。平台提供人工确认记录后，应用可[导出回归用例](https://fsiaonma.github.io/elpis/#ai/trace-eval.md)。
- **[Sandbox 外部执行](https://fsiaonma.github.io/elpis/#ai/sandbox.md)** 可把单次文档解析委托给应用提供的适配器。Elpis 限制等待时间并请求清理，外部服务负责执行隔离和强制资源限额。
- **模型：**通过配置接入任何兼容 OpenAI 接口的服务，也可以写自己的 Provider 类。

## 快速开始

使用 Node.js 20.x（至少 20.19.0）或 22.12.0 及以上版本，搭配 npm 9 或更高版本。

```bash
mkdir my-app && cd my-app
npm init -y
npm install @fsiaonma/elpis
npm install -D typescript@6 @types/node@22 @types/express@5 nodemon concurrently
```

服务端入口 `server.js`：

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({ name: 'MyApp', homePage: '/view/project-list' });
```

一个接口 `app/modules/hello/hello.controller.ts`（旁边再放一个 `hello.module.ts`，把这个 Controller 列进去）：

```ts
import { Controller, Get, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';

@Controller('api/hello')
export class HelloController extends BaseController {
  @Get()
  hello(@Query('name') name = 'Elpis') {
    return this.success({ text: `Hello, ${name}` });
  }
}
```

一个 Agent `app/agents/assistant.agent.ts`：

```ts
import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'assistant',
  skills: [],   // app/skills/*.skill.ts 里的 Skill 名
  tools: [],    // 内置、自行注册或 MCP 工具的名字
  prompt: '你是一个助手，回答尽量简短。',
};

export default agent;
```

Elpis 加载的是 `dist/` 下编译后的文件，所以项目里还需要 `tsconfig.json`、前端构建用的 `build.js` 和几条 npm scripts，[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)里都有，可以直接复制。然后开两个终端：

```bash
npm run build:dev   # 前端：Vite 开发服务，127.0.0.1:9002
npm run dev         # 服务端：编译 TypeScript 并监听 8080
```

打开 <http://localhost:8080/view/project-list>。

要调用模型，在 `config/config.local.js` 的 `ai.llm` 下加一项（`baseURL`、`model`、`apiKey`），然后：

```bash
POST /api/ai/agent/run          { "agent": "assistant", "input": "..." }
POST /api/ai/agent/run/stream   # 同上，以 SSE 返回：step、delta、done
```

路径里带 `/api` 的接口都要求请求签名。页面通过 `$curl` 调用时会自动带上；手工调试时，把路径加进 `apiSignVerify.whiteList`。

## 用配置写一个页面

```js
// model/shop/model.js（节选）
schemaConfig: {
  api: '/api/proj/product',
  schema: {
    type: 'object',
    properties: {
      product_name: {
        type: 'string',
        label: '商品名称',
        maxLength: 10,
        tableOption: { width: 200 },               // 表格里的一列
        searchOption: { comType: 'input' },        // 搜索栏里的一项
        createFormOption: { comType: 'input' },    // 新增表单里的一项
        editFormOption: { comType: 'input' },      // 编辑表单里的一项
        detailPanelOption: {},                     // 详情面板里的一行
      },
    },
    required: ['product_name'],
  },
}
```

页面用 `GET {api}/list` 加载表格，用 `GET`、`POST`、`PUT`、`DELETE {api}` 操作单条数据；这些接口由你按普通的 Nest Controller 来写。完整的配置说明在文档里：[model 与 project](https://fsiaonma.github.io/elpis/#frontend/model.md)、[菜单](https://fsiaonma.github.io/elpis/#frontend/menu.md)、[schema-view](https://fsiaonma.github.io/elpis/#frontend/schema-view.md)。

## 用 Elpis 做的项目

- [elpis-demo](https://github.com/fsiaonma/elpis-demo)：示例业务仓库，包含管理页面、Agent、Skill、知识库检索、评测和 MCP 服务。需要 MySQL。
- [elpis-repomap](https://github.com/fsiaonma/elpis-repomap)：把一个仓库变成上手报告，每条结论都引用到具体的代码行。

## 限制

- **文档站只有中文。**
- **登录要自己写。** Elpis 只校验请求签名；用户登录态和权限由业务模块实现，文档里有一个可以照着改的 Guard。
- **schema 页面需要接口。** 配置生成的是页面，不包括服务端；`api` 背后的接口要按固定约定手写。
- **开发时是两个进程：**Vite 开发服务和 Nest 服务。
- **默认文件存储**将会话记忆、Trace 和向量写入 `.elpis/`。Server 和 Job 可通过 `ai.store.memory.use` 指定[自定义会话存储](https://fsiaonma.github.io/elpis/#ai/memory.md)。向量存储另支持 Qdrant。
- **Guardrail** 按关键词和正则检查输入。开启 `ai.guardrail.validateArguments` 后，执行前还会按 `inputSchema` 校验 Skill 和 Tool 参数。业务权限仍由应用检查。

## 参与开发

```bash
git clone https://github.com/fsiaonma/elpis.git
cd elpis && npm install
npm run build        # 把服务端编译到 dist/
npm run build:watch  # 同上，改动后自动编译
npm test             # mocha
npm run lint
npm run docs:build   # 把 docs/**/*.md 打包给文档站
```

想在业务仓库里试你的改动，在这里执行 `npm link`，在业务仓库执行 `npm link @fsiaonma/elpis`。这时两边必须共用同一份 `@nestjs/*`、`class-validator` 和 `class-transformer`，[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)里有对应的 `paths` 写法。

每个阶段（Vite、Nest、Agent、Harness）的设计文档在 [`sdd/`](https://github.com/fsiaonma/elpis/tree/main/sdd)。

## 五项目联动示例

是服务变慢了，还是检查程序坏了？[参考应用](./examples/harness-integration/README.md) 用同一组 6 次测量跑两遍。修复 CSV 格式后，检查从计算失败变为能给出结果：**仍有 1 次超过 200 ms**。

应用先核对 RepoMap 的代码依赖和 Context 的工程约定，再通过受控 Sandbox 执行检查。Observe 记录两次运行，你逐项审核并批准两份预览后，Eval 按同一组断言比较修复前后。五个产品仍可独立使用。

[交互 Demo](https://fsiaonma.github.io/elpis/harness/index.html#/zh)（合成数据，不在本机执行） · [本地运行](./examples/harness-integration/README.md#简体中文) · [接入指南](https://fsiaonma.github.io/elpis/#guide/harness-integration.md)

## 许可证

[MIT](./LICENSE)
