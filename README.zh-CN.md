<div align="center">

# <img src="./docs/assets/favicon.svg" width="36" height="36" align="absmiddle" alt=""> Elpis

**为 Coding Agent 打造的 AI 全栈开发框架**

用 TypeScript 构建 Web 和 AI 应用。<br>
让编程助手按业务规则找到代码和测试。

**[官网](https://fsiaonma.github.io/elpis/)** · [文档](https://fsiaonma.github.io/elpis/#index.md) · [快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md) · [应用案例](https://fsiaonma.github.io/elpis/applications/)

[English](./README.md) · 简体中文

<a href="https://fsiaonma.github.io/elpis/applications/#elpis-wayplay"><img src="https://fsiaonma.github.io/elpis/site/previews/wayplay.webp" width="32%" alt="途演行程规划"></a>
<a href="https://fsiaonma.github.io/elpis/applications/#elpis-fitroom"><img src="https://fsiaonma.github.io/elpis/site/previews/fitroom.webp" width="32%" alt="小屋沙盘"></a>
<a href="https://fsiaonma.github.io/elpis/applications/#elpis-playlab"><img src="https://fsiaonma.github.io/elpis/site/previews/playlab.webp" width="32%" alt="万物互联实验室"></a>

[探索全部 8 个应用及源码 →](https://fsiaonma.github.io/elpis/applications/)

</div>

## 在 Codex 里试一条需求

> 请使用 Elpis 帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。

在空目录里试。需要 Node.js 22.12+、npm 和安装权限，传统应用无需模型密钥。让助手演示新增、刷新、调动部门和只读用户删除被拒。助手找不到框架时，附上 [3.0.0 快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)。

[编程助手指南](./DEVELOPMENT.md)包含本分支的起步模板与可选 [Elpis 开发 Skill](./skills/elpis-dev/SKILL.md)。已发布的 3.0.0 包未包含这两项。

## 用 Elpis 可以做什么？

假设你要做一套商品管理系统。开发时，**编程助手（Coding Agent）** 帮你找代码、改功能、跑测试。店员需要用自然语言查库存时，你可以再给系统加一个 **AI 助手**。如果只做管理后台，应用本身无需接入模型。

### 开发网站和管理后台

在 `app/pages/` 里写 Vue 页面，在 `app/modules/` 里写 NestJS 接口和业务逻辑。Elpis 用 Vite 构建前端，自动加载编译后的后端模块。

例如，定义一次「商品名称」字段，就能配置它在搜索栏、表格和编辑表单里的显示方式。你负责实现商品查询、保存和权限检查。需要定制交互时，也可以直接写 Vue 组件。

[页面与接口](https://fsiaonma.github.io/elpis/#guide/quick-start.md) · [清单教程](https://fsiaonma.github.io/elpis/#guide/crud.md) · [管理后台](https://fsiaonma.github.io/elpis/#frontend/schema-view.md)

### 让 AI 助手调用已有服务

把商品页已有的库存查询函数封装成 **Skill**，就能让助手把它当作工具使用。你选择模型和可用工具，Elpis 内置的 LangGraph 运行时负责调度，并记录每一步的执行结果。

店员问「A1 还有几件？」时，模型只需给出商品编号。服务端根据店员身份判断能查哪个仓库，只返回商品编号和可用数量。商品页和对话窗口共用一套权限规则，进货成本留在服务端。

[首个智能体](https://fsiaonma.github.io/elpis/#guide/first-agent.md) · [复用服务](https://fsiaonma.github.io/elpis/#guide/core.md) · [知识库](https://fsiaonma.github.io/elpis/#ai/rag.md) · [MCP](https://fsiaonma.github.io/elpis/#ai/mcp.md)

### 和编程助手一起维护已有项目

保留原来的技术栈，先选一个业务操作。库存示例在 [elpis.capabilities.json](./examples/stock/elpis.capabilities.json) 里把查询库存登记为 `stock.read`。用这个名字就能找到下面三份文件。

[业务规则](./examples/stock/README.md) · [查询函数](./examples/stock/src/stock.js) · [回归测试](./examples/stock/check.js)

试着把这段话交给编程助手。

> 新增库存报表前，先查清哪些地方在用库存查询。报表能显示进货成本吗？请引用项目里的规则，列出需要复跑的测试和扫描范围之外的代码。

编程助手可以用 Elpis 命令行查找指定目录里的调用方。改完后，再运行测试，确认无权访问时没有读取库存，授权后也只返回允许的字段。

[已有项目](https://fsiaonma.github.io/elpis/#guide/adopt.md) · [编程助手](https://fsiaonma.github.io/elpis/#guide/assistant.md) · [业务能力](https://fsiaonma.github.io/elpis/#guide/capability.md)

## 快速开始

准备 Node.js **22.12.0+** 和 npm **9+**。在空目录安装 Elpis，无需克隆框架仓库。

```bash
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
```

**做一个网页**　按 [全栈入门教程](https://fsiaonma.github.io/elpis/#guide/quick-start.md) 安装开发工具，创建页面和接口。输入 `Mina`，页面会显示后端返回的 **Hello, Mina**。

**试用智能体**　展开下方的 AI 示例，无需模型密钥就能复现一次「库存查对了，回答却错了」的情况。

**接入已有项目**　跟着 [渐进接入教程](https://fsiaonma.github.io/elpis/#guide/adopt.md) 给一个现有函数补充业务声明，检查哪些代码依赖它。无需启动 Elpis 服务。

<details>
<summary>Web 示例 · 如何连接页面和接口</summary>

这是入门教程的 `server.js`。内置 AI 运行时默认开启。只开发 Web 功能时，设置 `aiRuntime: false` 即可关闭。

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
  aiRuntime: false,
});
```

1. 在 `app/pages/` 下创建 `entry.project-list.js`，对应页面地址 `/view/project-list`。
2. 在 `app/modules/` 下写 NestJS 控制器，处理 `GET /api/hello`。页面用 [`$curl`](https://fsiaonma.github.io/elpis/#frontend/curl.md) 发起带签名的请求。
3. 补齐[教程中的文件和脚本](https://fsiaonma.github.io/elpis/#guide/quick-start.md)后，在两个终端分别运行 `npm run build:dev` 和 `npm run dev`。打开 `http://127.0.0.1:8080/` 试用。

</details>

<details>
<summary>AI 示例 · 离线查库存，无需模型密钥</summary>

按上文安装 Elpis 后，在同一目录执行以下命令（macOS、Linux 或 WSL）。示例使用模拟数据和固定回复的本地模型，无需数据库或 Docker。

```sh
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
cd stock
../node_modules/.bin/elpis capability verify stock.read
node check.js
node agent.js
```

CLI 核对文件引用。`check.js` 验证未授权时读取次数为零。`agent.js` 实际运行智能体和查询工具。留意下面几行输出。

```text
stock.read OK
stock.read binding matched
stock.read trace saved
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

第一版助手无论被拒绝还是查到库存，都说「已完成」。修复版根据查询结果回答「A1 库存 7」。[库存服务](./examples/stock/src/stock.js)决定谁可以查、可以看到哪些字段，[助手工具](./examples/stock/src/stock.skill.js)把请求交给它。

</details>

<details>
<summary>维护示例 · 查找库存查询的调用方</summary>

在上面复制出的 `stock/` 目录里，复核编程助手对库存报表的分析。用 [Context](https://fsiaonma.github.io/elpis/#guide/context.md) 查规则和实现，用 [RepoMap](https://fsiaonma.github.io/elpis/#guide/repomap.md) 生成候选快照。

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

预期状态为 `matched`，可以看到 `src/stock.skill.js` 的直接引用。扫描范围只有 `src/`，根目录的 `check.js` 需要另查。

排查错误回答时，用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 确认实际执行的工具，用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 对照预期检查取数和回答。详见[维护指南](./docs/guide/ai-maintenance.md)。

</details>

<details>
<summary>后台任务 · 用 Job 运行智能体</summary>

沿用入门教程的 TypeScript 配置，按[模型接入指南](https://fsiaonma.github.io/elpis/#ai/llm.md)配置 `MockProvider`。下面这个 [Job](https://fsiaonma.github.io/elpis/#server/job.md) 使用默认开启的 AI 运行时，无需启动 Web 服务。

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

## 参考资料

[框架概览](https://fsiaonma.github.io/elpis/#index.md) · [部署](https://fsiaonma.github.io/elpis/#guide/dev-deploy.md) · [新特性](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [日志](./CHANGELOG.md) · [npm](https://www.npmjs.com/package/@fsiaonma/elpis)

<details>
<summary>上线配置、版本升级和框架开发</summary>

- 对外开放[内置 AI 接口](https://fsiaonma.github.io/elpis/#ai/api.md)前，用 `ai.access` 配置身份识别、授权和回答过滤。显式调用内置 [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md) 执行登记任务时需要本机 Docker 和已审核的镜像，失败时不会回退到宿主机。
- [从 2.2 升级与回退](./docs/guide/upgrade-3.0.md) · [升级到 2.2](./docs/guide/upgrade-2.2.md) · [工程基准](./docs/guide/benchmark-3.0.md)。离线安装 `fsiaonma-elpis-3.0.0.tgz` 前请核对完整性摘要。
- 开发框架源码建议使用 Node.js 22.x 的 22.22.3 及以上版本，或 24.x 的 24.15.0 及以上版本。依次执行 `npm ci`、`npm run build`、`npm test`。

</details>

[参与贡献](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [报告安全问题](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md) · [MIT](./LICENSE)
