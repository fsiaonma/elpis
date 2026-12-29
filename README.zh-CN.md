<div align="center">

<img src="./docs/assets/favicon.svg" width="68" height="68" alt="Elpis" />

# Elpis

**为开发者和 AI 编程助手打造的 TypeScript 全栈框架**

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)](https://nodejs.org/)
[![MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

[English](./README.md) · **简体中文** · [官网](https://fsiaonma.github.io/elpis/) · [快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md) · [应用案例](https://fsiaonma.github.io/elpis/applications/)

</div>

Elpis 把前端页面、服务端接口和 AI 助手放在同一个项目里。你可以用 **Vue 和 Vite** 做页面，用 **NestJS** 写接口和后台任务，再按需接入基于 **LangGraph** 的智能体（Agent），让它调用已有的业务服务。

比如在库存系统里，店员可以在表格里搜索商品，也可以直接问助手「A1 还剩几件？」两种入口共用一个查询函数，就能在一处规定谁能查哪个仓库、哪些字段可以返回。店员能看到库存数量，进货成本留在服务端。

开发时，把这条规则、实现和测试写进项目的业务声明，[编程助手](https://fsiaonma.github.io/elpis/#guide/assistant.md)就能通过 Elpis 命令行查到它们，分析改动会影响哪些调用方。即使应用只提供表格查询，也能用这套方式维护代码。

## 从哪里开始

| 你的目标 | 第一步 |
| --- | --- |
| 开发 Web 应用 | [从空目录做一个页面和接口](https://fsiaonma.github.io/elpis/#guide/quick-start.md)，再把它改成[可增删改查的清单](https://fsiaonma.github.io/elpis/#guide/crud.md)。只做 Web 功能时可用 `aiRuntime: false` 关闭内置 Agent。 |
| 给应用加 AI 助手 | 先跑下方的[库存示例](./examples/stock/README.md)，再跟着[第一个离线 Agent](https://fsiaonma.github.io/elpis/#guide/first-agent.md)自己接入查询函数。无需模型密钥。 |
| 维护已有系统 | [选一个现有函数](https://fsiaonma.github.io/elpis/#guide/adopt.md)，记录业务规则，查找受改动影响的调用方。可以沿用原来的 Web 框架。 |

想先看完整应用？试试[小屋沙盘](https://fsiaonma.github.io/elpis-fitroom/)里的家具布局和通道检查，或在[智能知识问答](https://fsiaonma.github.io/elpis-rag/)中沿着回答的引用查阅原文。

## 一个 Elpis 应用是怎么组织的？

以库存应用为例，你可以从页面和接口开始，按需添加其余目录。

| 应用目录 | 你在这里写什么 | Elpis 提供什么 |
| --- | --- | --- |
| `app/pages/` | 商品列表、搜索框和详情页 | [Vue 页面入口](https://fsiaonma.github.io/elpis/#frontend/entry.md)、Vite 构建，也可以用[一份字段配置](https://fsiaonma.github.io/elpis/#frontend/schema-view.md)生成表格、搜索栏和表单。 |
| `app/modules/` | 库存接口、权限判断和数据查询 | 加载编译后的 NestJS 模块，提供[控制器](https://fsiaonma.github.io/elpis/#server/controller.md)和[数据库访问](https://fsiaonma.github.io/elpis/#server/service.md)支持。 |
| `app/skills/` | 把已有的库存查询封装成 Agent 可以调用的函数（Skill） | [注册 Skill](https://fsiaonma.github.io/elpis/#ai/skill.md)，将调用参数和本次请求的上下文传给它。 |
| `app/agents/` | 指定店员助手的职责和可用工具 | [调度模型和工具](https://fsiaonma.github.io/elpis/#ai/overview.md)，记录执行过程，支持[流式回答](https://fsiaonma.github.io/elpis/#ai/api.md)。 |
| `app/jobs/` | 每天由外部调度器触发的库存报表 | [独立运行一次任务](https://fsiaonma.github.io/elpis/#server/job.md)，复用服务端依赖，无需启动 HTTP 服务。 |

模型由应用选择。需要让助手查阅文档、记住上下文或使用外部工具时，可以接入[知识检索（RAG）](https://fsiaonma.github.io/elpis/#ai/rag.md)、[多轮记忆](https://fsiaonma.github.io/elpis/#ai/memory.md)和 [MCP](https://fsiaonma.github.io/elpis/#ai/mcp.md)。

## 做出第一个页面

准备 Node.js **22.12.0+** 和 npm **9+**。[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)给出了从空目录安装到启动的全部文件和命令。先做一个问候页就能看清前后端如何配合，无需数据库或模型。

这是教程里的服务入口 `server.js`。

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
  aiRuntime: false,
});
```

1. `homePage` 指向首页。Elpis 根据 `app/pages/project-list/entry.project-list.js` 的文件名生成页面入口 `/view/project-list`。
2. Vue 页面通过框架的 [`$curl`](https://fsiaonma.github.io/elpis/#frontend/curl.md) 发送带签名的 `GET /api/hello?name=Mina`，NestJS 控制器返回问候语。
3. 按教程在两个终端分别运行 `npm run build:dev` 和 `npm run dev`。打开 `http://127.0.0.1:8080/`，把名字改成 `Mina`，点击「打招呼」，页面就会显示 **Hello, Mina**。

## 不用模型密钥，跑一次库存查询

下面是独立的命令行示例。它用模拟数据和固定回复的本地模型，实际运行库存服务、Agent 和 Skill。在另一个空目录执行以下命令（macOS、Linux 或 WSL）。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
cd stock
node -e "require('./src/stock').stock.invoke({ sku: 'A1' }, { warehouse: 'north', canRead: true }).then(console.log)"
../node_modules/.bin/elpis capability verify stock.read
node check.js
node agent.js
```

第一条查询会打印 `{ sku: 'A1', available: 7 }`。打开[库存服务](./examples/stock/src/stock.js)和 [Skill](./examples/stock/src/stock.skill.js) 可以看到，两者共用 [Core](https://fsiaonma.github.io/elpis/#guide/core.md) 绑定的授权和字段筛选逻辑。示例在命令里模拟店员身份，实际应用应从服务端已验证的会话获取权限。

CLI 检查文件引用。`check.js` 验证无权时不会读取库存，`agent.js` 再检查助手如何回答。留意这几行输出。

```text
stock.read OK
stock.read binding matched
stock.read trace saved
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

- `failed -> succeeded` 比较两次请求。第一次没有权限，第二次获准读取，但助手两次都说「已完成」。
- `answer-mismatch -> passed` 比较同样有权限的两版助手。修复后，助手根据查询结果回答「A1 库存 7」。

<details>
<summary>让编程助手查清新增库存报表会影响哪些代码</summary>

在复制出的 `stock/` 目录里试试这条指令。

> 我想新增库存报表。请找出不能返回成本的依据，列出已确认的调用方和扫描遗漏的范围，再说明如何验证未授权的请求没有读取库存。

用 [Context](https://fsiaonma.github.io/elpis/#guide/context.md) 查看规则和实现，再为 [RepoMap](https://fsiaonma.github.io/elpis/#guide/repomap.md) 生成候选快照。

```sh
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability snapshot > candidate.json
cat candidate.json
```

核对引用后，只在这个新副本里保存第一份基线并重新扫描。

```sh
cp candidate.json elpis.impact.json
../node_modules/.bin/elpis capability impact stock.read --strict
```

预期状态为 `matched`，可找到 `src/stock.skill.js` 的直接引用。扫描范围只有 `src/`，根目录的 `check.js` 需要另查。

要追查一次错误回答，可以用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 确认执行过哪个 Skill，再用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 核对取数和回答。完整步骤见[维护指南](./docs/guide/ai-maintenance.md)。

</details>

<details>
<summary>在 TypeScript 应用中用 Job 运行一个最小 Agent</summary>

沿用快速开始的 TypeScript 配置，按[模型接入指南](https://fsiaonma.github.io/elpis/#ai/llm.md)配置 `MockProvider`。内置 AI 运行时默认开启。这个 Job 使用默认设置，Agent 无需工具。

`app/agents/assistant.agent.ts`

```ts
import type { AgentDefinition } from '@fsiaonma/elpis';

const assistant: AgentDefinition = {
  name: 'assistant',
  skills: [],
  tools: [],
  prompt: 'Answer the user concisely.',
};
export default assistant;
```

`app/jobs/digest.job.ts`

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

在应用根目录编译并运行，预期输出 `[mock] hello`。

```sh
npx tsc -p .
node -e "require('@fsiaonma/elpis').jobStart('digest', { input: 'hello' }).then(r => console.log(r.output))"
```

</details>

## 部署、升级与贡献

- 对外开放[内置 AI 接口](https://fsiaonma.github.io/elpis/#ai/api.md)前，用 `ai.access` 配置身份识别、授权和回答过滤。只有显式调用内置 [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md) 执行已登记任务时才需要本机 Docker 和已审核的镜像，失败时不会回退到宿主机执行。
- [版本变化](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [更新日志](./CHANGELOG.md) · [从 2.2 升级与回退](./docs/guide/upgrade-3.0.md) · [更早版本升级到 2.2](./docs/guide/upgrade-2.2.md) · [工程基准](./docs/guide/benchmark-3.0.md)。离线安装 `fsiaonma-elpis-3.0.0.tgz` 前请核对完整性摘要。
- 开发框架源码建议使用 Node.js 22.x 的 22.22.3 及以上版本，或 24.x 的 24.15.0 及以上版本。在仓库根目录依次运行 `npm ci`、`npm run build` 和 `npm test`。

[参与贡献](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [私下报告安全问题](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md) · [MIT 许可证](./LICENSE)
