<div align="center">

# <img src="./docs/assets/favicon.svg" width="36" height="36" align="absmiddle" alt=""> Elpis

**为 Coding Agent 打造的 AI 全栈开发框架**

用 TypeScript 开发 Web 应用，让 AI 助手复用已有接口和权限规则。<br>
和 Codex 一起改功能时，从业务规则找到代码和测试，验证改动是否生效。

**[官网](https://fsiaonma.github.io/elpis/)** · [文档](https://fsiaonma.github.io/elpis/#index.md) · [快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md) · [应用案例](https://fsiaonma.github.io/elpis/applications/)

[English](./README.md) · 简体中文

</div>

## 用 Elpis 可以做什么？

- [搭建管理后台](https://fsiaonma.github.io/elpis/#guide/crud.md)　用 Vue 和 NestJS 做商品列表、搜索和编辑。只做 Web 应用时，无需接入模型。
- [给应用加 AI 助手](https://fsiaonma.github.io/elpis/#guide/first-agent.md)　店员问「A1 还有几件？」时，助手调用已有的库存查询。服务端按店员权限返回数量，进货成本留在服务端。
- [接手已有项目](https://fsiaonma.github.io/elpis/#guide/adopt.md)　要加库存报表，先查哪些页面和工具在用同一个函数，再运行相关测试，确认新报表没有泄露成本。

## 快速开始

准备 Node.js **22.12.0+** 和 npm **9+**。在空目录安装 Elpis，无需克隆框架仓库。

```bash
npm init -y
npm install --save-exact @fsiaonma/elpis
```

**可选的空项目初始化**　在当前目录直接描述需求就能开始。若要另建子目录，先预览文件。只在清单恰好包含 `package.json`、`.gitignore`、`AGENTS.md`、`sdd/README.md` 时继续。若旧版列出示例文件，请跳过初始化。

```bash
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent
```

目标目录必须尚不存在。选一条命令，在末尾加 `--write` 再运行。进入新目录，核对依赖后运行 `npm install`。页面、业务规则和测试由你和 Codex 根据实际需求编写。

有了自己的实现和 `elpis.capabilities.json` 后，运行 `./node_modules/.bin/elpis delivery <id> --plan`，把 `<id>` 换成自己的能力 ID。`acceptance: not-run` 表示尚未执行测试。[审核快照并验证改动](https://fsiaonma.github.io/elpis/#guide/codex-3.1.md)。

## 用 Codex 开发员工管理系统

也可以在另一个空目录打开 Codex，粘贴下面的需求。准备好上述环境和安装权限即可，无需预装 Skill 或配置应用模型密钥。

```text
请使用 Elpis（@fsiaonma/elpis）帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。
用虚构数据，本地启动后给我地址和测试账号。

给调岗操作加请求 ID，演示怎么查耗时和错误。日志里不要存姓名或令牌。

用只读账号尝试删除员工，再用管理员发起无签名请求。确认两次都失败，数据不变。

运行新增、调岗、刷新和越权删除的回归测试。告诉我结果、遗漏和复跑方法。
```

[跟着四步做一遍](https://fsiaonma.github.io/elpis/#guide/collaboration.md) · [查看安装指南](https://fsiaonma.github.io/elpis/#guide/quick-start.md)

### 用 Codex Skill 开发、排错和验证

[先装到当前项目](https://fsiaonma.github.io/elpis/#guide/assistant.md)，重开会话后，选一句发给 Codex。

- **开发项目**　$elpis-dev 帮我建一个员工管理系统，能新增员工、调岗，支持只读账号。
- **排查慢请求**　$elpis-observe 调岗很慢。用脱敏日志查这次请求，告诉我时间花在哪。
- **检查权限**　$elpis-security 用测试账号检查只读用户能否删除员工，核对数据有没有变化。
- **验证修复**　$elpis-eval 调岗后刷新又回到原部门。先复现，再用同一用例验证修复。

**怎么验收**　新增后能查到员工，调岗后能按请求 ID 找到耗时。只读账号删除被拒且写入为零。同一个测试在修复前失败，修复后通过。

**从需求文档开始**　给 Codex 一句「按 docs/调岗.md 增加调岗审批」。开发 Skill 会先整理需求、方案和验收任务（SDD）。小改动直接验证。

**换个会话继续**　从模板生成的 `AGENTS.md` 和 `sdd/README.md` 找到当前任务，再按 `elpis.capabilities.json` 从业务规则定位实现和 `check.js` 里的回归用例。

[本地安装说明](./DEVELOPMENT.md) · [查看开发 Skill](./skills/elpis-dev/SKILL.md)

应用里有 AI 助手时，用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 按 runId 查获准查看的运行记录，用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 比对数据与回答。持续告警、服务端授权和业务测试仍需应用接入。

## 看看用 Elpis 做出的应用

<div align="center">

<a href="https://fsiaonma.github.io/elpis/applications/#elpis-wayplay"><img src="https://fsiaonma.github.io/elpis/site/previews/wayplay.webp" width="32%" alt="途演行程规划"></a>
<a href="https://fsiaonma.github.io/elpis/applications/#elpis-fitroom"><img src="https://fsiaonma.github.io/elpis/site/previews/fitroom.webp" width="32%" alt="小屋沙盘"></a>
<a href="https://fsiaonma.github.io/elpis/applications/#elpis-playlab"><img src="https://fsiaonma.github.io/elpis/site/previews/playlab.webp" width="32%" alt="万物互联实验室"></a>

[探索全部 12 个应用及源码 →](https://fsiaonma.github.io/elpis/applications/)

</div>

## 页面和 AI 助手如何共用一套规则

### 开发网站和管理后台

在 `app/pages/` 里写 Vue 页面，在 `app/modules/` 里写 NestJS 接口和业务逻辑。Elpis 用 Vite 构建前端，自动加载编译后的后端模块。

例如，定义一次「商品名称」字段，就能配置它在搜索栏、表格和编辑表单里的显示方式。你负责实现商品查询、保存和权限检查。需要定制交互时，也可以直接写 Vue 组件。

[页面与接口](https://fsiaonma.github.io/elpis/#guide/quick-start.md) · [清单教程](https://fsiaonma.github.io/elpis/#guide/crud.md) · [管理后台](https://fsiaonma.github.io/elpis/#frontend/schema-view.md)

### 让 AI 助手调用已有服务

把商品页已有的库存查询函数封装成 **Skill**，就能让助手把它当作工具使用。你选择模型和可用工具，Elpis 内置的 LangGraph 运行时负责调度，并记录每一步的执行结果。

店员问「A1 还有几件？」时，模型只需给出商品编号。服务端根据店员身份判断能查哪个仓库，只返回商品编号和可用数量。商品页和对话窗口共用一套权限规则，进货成本留在服务端。

[首个智能体](https://fsiaonma.github.io/elpis/#guide/first-agent.md) · [复用服务](https://fsiaonma.github.io/elpis/#guide/core.md) · [知识库](https://fsiaonma.github.io/elpis/#ai/rag.md) · [MCP](https://fsiaonma.github.io/elpis/#ai/mcp.md)

### 和编程助手一起维护已有项目

保留原来的技术栈，先选一个业务操作。库存示例在 [elpis.capabilities.json](https://github.com/fsiaonma/elpis/blob/main/examples/stock/elpis.capabilities.json) 里把查询库存登记为 `stock.read`。用这个名字就能找到下面三份文件。

[业务规则](https://github.com/fsiaonma/elpis/blob/main/examples/stock/README.md) · [查询函数](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.js) · [回归测试](https://github.com/fsiaonma/elpis/blob/main/examples/stock/check.js)

试着把这段话交给编程助手。

> 新增库存报表前，先查清哪些地方在用库存查询。报表能显示进货成本吗？请引用项目里的规则，列出需要复跑的测试和扫描范围之外的代码。

编程助手可以用 Elpis 命令行查找指定目录里的调用方。改完后，再运行测试，确认无权访问时没有读取库存，授权后也只返回允许的字段。

[已有项目](https://fsiaonma.github.io/elpis/#guide/adopt.md) · [编程助手](https://fsiaonma.github.io/elpis/#guide/assistant.md) · [业务能力](https://fsiaonma.github.io/elpis/#guide/capability.md)

<details>
<summary>更多示例 · 简历分析、换会话加功能、排查错误回答</summary>

**新建一个 AI 应用** · 在另一个空目录中试。

```text
请使用 Elpis（@fsiaonma/elpis）帮我开发一个 AI 简历分析系统，支持上传、信息提取、职位匹配和对话。只用合成简历和本地模拟模型，不读取密钥或调用云端服务。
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

**怎样核对简历回答**　启用[执行摘要](https://fsiaonma.github.io/elpis/#guide/codex-3.1.md)，按同一 runId 查助手调用了哪个工具，再对照授权访问记录和实际回答。不要把简历原文写入 Trace。

</details>

## 运行更多示例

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

[观看 45 秒库存验收演示](https://fsiaonma.github.io/elpis/stock-demo.html)

<details>
<summary>AI 示例 · 离线查库存，无需模型密钥</summary>

可选的源码仓库练习。仅在旁边已有 [Elpis 源码](https://github.com/fsiaonma/elpis/tree/main/examples/stock)（`../elpis`）时，在全新练习目录安装框架，审查示例后执行。自己的项目跳过这一节。

```sh
cp -R ../elpis/examples/stock ./stock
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

第一版助手无论被拒绝还是查到库存，都说「已完成」。修复版根据查询结果回答「A1 库存 7」。[库存服务](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.js)决定谁可以查、可以看到哪些字段，[助手工具](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.skill.js)把请求交给它。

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

[框架概览](https://fsiaonma.github.io/elpis/#index.md) · [部署](https://fsiaonma.github.io/elpis/#guide/dev-deploy.md) · [开发与维护工具](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [更新日志](./CHANGELOG.md) · [npm](https://www.npmjs.com/package/@fsiaonma/elpis)

<details>
<summary>上线配置、版本升级和框架开发</summary>

- 对外开放[内置 AI 接口](https://fsiaonma.github.io/elpis/#ai/api.md)前，用 `ai.access` 配置身份识别、授权和回答过滤。显式调用内置 [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md) 执行登记任务时需要本机 Docker 和已审核的镜像，失败时不会回退到宿主机。
- [升级与回退](./docs/guide/upgrade-3.0.md) · [早期版本迁移](./docs/guide/upgrade-2.2.md) · [工程基准](./docs/guide/benchmark-3.0.md)。离线安装前，按升级指南核对归档的完整性摘要。
- 开发框架源码建议使用 Node.js 22.x 的 22.22.3 及以上版本，或 24.x 的 24.15.0 及以上版本。依次执行 `npm ci`、`npm run build`、`npm test`。

</details>

[参与贡献](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [报告安全问题](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md) · [MIT](./LICENSE)
