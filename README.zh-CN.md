<div align="center">

# <img src="./docs/assets/favicon.svg" width="36" height="36" align="absmiddle" alt=""> Elpis

**为 Coding Agent 打造的 AI 全栈开发框架**

把业务需求交给 Codex，用 Elpis 和 TypeScript 构建 Web 与 AI 应用。<br>
创建项目 · 监控请求 · 验证权限 · 质量回归

**[官网](https://fsiaonma.github.io/elpis/)** · [文档](https://fsiaonma.github.io/elpis/#index.md) · [快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md) · [应用案例](https://fsiaonma.github.io/elpis/applications/)

[English](./README.md) · 简体中文

</div>

## 在 Codex 里做一个项目

用 Codex 打开空目录，准备 Node.js 22.12+、npm 9+ 和安装权限。**复制下面整段发给 Codex。** 无需模型密钥。已配置开发 Skill 时，可在开头加 `$elpis-dev`。

```text
请使用 Elpis 帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。
使用 @fsiaonma/elpis 和虚构数据。本地启动后给我地址、测试账号和停止命令。

每次调岗都返回请求 ID，在服务端记录同一 ID、耗时、结果和错误码。
演示如何用同一个 ID 从浏览器查到服务端日志。不要记录姓名或令牌。

在服务端校验权限。用只读账号带签名调用删除接口，再用管理员账号去掉签名重试。
确认两次请求都被拒绝，员工记录不变。

补上新增、刷新、调岗和越权删除的回归测试并运行。
列出测试命令、实际结果和未验证项，把复跑步骤写进 AGENTS.md。
```

**拿到项目后**　打开本地地址，调岗后刷新。用请求 ID 找到日志，核对两次删除被拒后数据没变，再按 AGENTS.md 复跑测试。

[逐步跟做，查看每一步的结果](https://fsiaonma.github.io/elpis/#guide/collaboration.md) · [配置可选的 $elpis-dev 开发 Skill](https://fsiaonma.github.io/elpis/#guide/assistant.md)

**还想让 AI 查员工？** 给应用接入受服务端权限约束的业务 Skill。用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 按 `runId` 核查获准查看的运行记录，用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 分别检查取数结果和回答是否符合事先约定。

## 3.1.0 预览增加了什么？

**npm 正式版仍是 3.0.0。** 3.0 已能让 Codex 在已有项目里查规则、找调用方、跑测试。3.1.0 把起步代码和交接说明一起生成，让第一次开发和下一次接手都有据可查。

- **创建 Web 应用**　`web` 模板生成 Vue 页面和带签名的 NestJS 接口，默认关闭内置 AI。输入 Mina，页面和接口都显示 Hello, Mina。
- **离线试跑 Agent**　`agent` 模板生成库存查询任务，用固定模型和合成数据，无需密钥。无权时读取 0 次，答错时测试能指出错误。
- **换个会话继续开发**　两套模板都生成 `AGENTS.md`、`elpis.capabilities.json` 和 `check.js`。不粘贴旧聊天，要求 Codex 指出规则、代码入口和测试。
- **让 Codex 按项目约定工作**　[开发指南](./DEVELOPMENT.md)和可选的 [elpis-dev 开发 Skill](./skills/elpis-dev/SKILL.md) 指导它核对版本、选择模板。安装后可在 Codex 中用 `$elpis-dev` 显式调用。

**试用预览版** · 在 Elpis 源码根目录运行 `node starter/start.cjs web my-web`，先看文件清单，不写入磁盘。[查看两种模板的创建步骤](https://fsiaonma.github.io/elpis/#guide/codex-3.1.md)。模板提供最小示例，员工管理等业务仍由 Codex 按需求实现。

**使用正式版** · 如果 Codex 找不到 Elpis，给它 `npm install --save-exact @fsiaonma/elpis@3.0.0` 和[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)。正式包不含上述模板和开发 Skill。已有项目保留锁定版本。

## 看看用 Elpis 做出的应用

<div align="center">

<a href="https://fsiaonma.github.io/elpis/applications/#elpis-wayplay"><img src="https://fsiaonma.github.io/elpis/site/previews/wayplay.webp" width="32%" alt="途演行程规划"></a>
<a href="https://fsiaonma.github.io/elpis/applications/#elpis-fitroom"><img src="https://fsiaonma.github.io/elpis/site/previews/fitroom.webp" width="32%" alt="小屋沙盘"></a>
<a href="https://fsiaonma.github.io/elpis/applications/#elpis-playlab"><img src="https://fsiaonma.github.io/elpis/site/previews/playlab.webp" width="32%" alt="万物互联实验室"></a>

[探索全部 8 个应用及源码 →](https://fsiaonma.github.io/elpis/applications/)

</div>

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

<details>
<summary>更多示例 · 简历分析、换会话加功能、排查错误回答</summary>

**新建一个 AI 应用** · 在另一个空目录中试。

```text
请使用 Elpis 帮我开发一个 AI 简历分析系统，支持上传、信息提取、职位匹配和对话。只用合成简历和本地模拟模型，不读取密钥或调用云端服务。
```

用前端、后端两份测试简历切换岗位，检查排名和回答是否跟着变化。换个身份，确认读不到原来的简历。

**换一个 Codex 会话继续开发** · 打开刚才的简历项目，保留源码、锁文件和测试。

```text
请给现有系统增加候选人推荐功能。按职位对简历排序，复用已有的匹配规则和权限检查，确保原来的上传、匹配和对话仍能使用。
```

**排查用户反馈** · 适用于已经有面试进度查询的系统。只提供有权查看的脱敏记录。

```text
用户反馈 AI 助手查到的面试进度不对。请先写测试复现问题，再核对查了谁、返回了什么、助手怎么回答，修复后重跑测试。
```

**实测限制**　在 18 次独立开发对照中，使用 3.1.0 候选包构建的两份简历应用都能回答问题，但没有保留可回读的 Trace。验收时要用同一 `runId` 核对实际读取的记录，不能只看最终回答。查看[完整演练与交接清单](https://fsiaonma.github.io/elpis/#guide/collaboration.md)。

</details>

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
