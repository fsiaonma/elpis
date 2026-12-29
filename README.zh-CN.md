<div align="center">

<img src="./docs/assets/favicon.svg" width="68" height="68" alt="Elpis" />

# Elpis 3.0

**面向 AI 编程助手的全栈框架，让 AI 开发和维护传统系统与 AI 应用。**

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)](https://nodejs.org/)
[![MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

[English](./README.md) · **简体中文** · [官网](https://fsiaonma.github.io/elpis/) · [3.0 新能力](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [从 2.2 升级](./docs/guide/upgrade-3.0.md) · [更新日志](./CHANGELOG.md)

</div>

让编程助手在改代码前找到业务规则和调用方，改完后检查实际读取的数据和最终回答。传统应用可以关闭内置 Agent。需要 Agent 时，让它和 Web 接口共用同一份授权与字段规则。

| 你要做什么 | 从这里开始 |
| --- | --- |
| 无密钥体验 | [运行库存示例](./examples/stock/README.md)，亲眼看一次“调用成功，回答却错了”的修复 |
| 接手已有系统 | [登记一个业务操作](https://fsiaonma.github.io/elpis/#guide/adopt.md)，给[编程助手](https://fsiaonma.github.io/elpis/#guide/assistant.md)一份可核对的说明。无需迁移框架 |
| 创建应用 | 用 `aiRuntime: false` 做[可增删改查的清单](https://fsiaonma.github.io/elpis/#guide/crud.md)，或让[离线 Agent](https://fsiaonma.github.io/elpis/#guide/first-agent.md)实际调用 Skill |

## 不用模型密钥，先跑一次库存验收

准备 Node.js **22.12.0+**、npm 和 POSIX Shell，在空目录执行。随包的[库存示例](./examples/stock/README.md)使用合成数据和固定模型，在本机运行普通服务和真实的 Agent 调度流程，无需数据库或 Docker。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
cd stock
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability verify stock.read
node check.js
node agent.js
```

终端中的关键输出如下。

```text
stock.read OK
stock.read binding matched
stock.read trace saved
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

| 关键输出 | 验证了什么 |
| --- | --- |
| `stock.read OK` | 拒绝访问时读取次数为零。授权后只返回商品编号和数量，成本留在服务端。 |
| `stock.read failed -> succeeded` | 第一版助手两次都说“已完成”。实际第一次被拒绝，第二次才获准读取。 |
| `stock.read answer-mismatch -> passed (fixed)` | 两个版本都查到了 A1，只有修复版正确回答了库存数量 7。 |

`failed -> succeeded` 比较两种权限，`answer-mismatch -> passed` 比较相同权限下的两版实现。两者都运行在 Elpis 3.0.0 上。CLI 核对文件引用，脚本验证业务行为。

## 3.0 新增了什么？

Elpis 2.2 已能运行 Agent、记录 Trace 和检查工具调用。**3.0 让编程助手从一项业务出发，查清改动影响，再验证改动后的业务结果。** 所需能力随一个 npm 包交付。

| 什么时候用 | 能做什么 |
| --- | --- |
| 改动前 | 用 [Context](https://fsiaonma.github.io/elpis/#guide/context.md) 找到禁止返回成本的依据，用 [RepoMap](https://fsiaonma.github.io/elpis/#guide/repomap.md) 重扫声明范围，发现新加的报表调用方。 |
| 执行时 | 通过 [Core](https://fsiaonma.github.io/elpis/#guide/core.md) 复用授权和字段筛选。需要隔离运行的任务可以登记到 [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md)。 |
| 改动后 | 用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 追到实际运行的 Skill 和部署版本，用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 核对读取对象、权限范围、返回字段和回答。 |

## 把下一次改动交给编程助手

让编程助手打开样例目录，试着给它这条任务。

> 准备新增库存报表。先找出成本不能返回给用户的依据。哪些调用方已经查到？哪些不在扫描范围里？怎样验证拒绝请求后没有发生读取？

在 `stock/` 下生成候选快照。先查看其中的引用，确认后只在新复制的样例目录中建立第一份基线。

```sh
../node_modules/.bin/elpis capability snapshot > candidate.json
cat candidate.json
```

```sh
cp candidate.json elpis.impact.json
../node_modules/.bin/elpis capability impact stock.read --strict
```

预期为 `matched`，并找到 `src/stock.skill.js` 的直接引用。声明范围只有 `src/`，根目录的 `check.js` 仍需单独核对。试着[新增报表调用方](https://fsiaonma.github.io/elpis/#guide/repomap.md)，观察检查变为 `stale` 并返回退出码 3。运行时绑定和独立回归步骤见 [AI 接手指南](./docs/guide/ai-maintenance.md)。

## 根据你的项目选择入口

| 想做什么 | 从哪里开始 |
| --- | --- |
| 开发 Web 应用 | 用 NestJS 和 TypeScript [写第一个接口](https://fsiaonma.github.io/elpis/#guide/quick-start.md)，再用 Vite 接入 [Vue 页面](https://fsiaonma.github.io/elpis/#frontend/entry.md)。 |
| 复用一条业务规则 | 从 `@fsiaonma/elpis/core` 导入 `loadCapabilityDefinition` 和 `bindCapability`。应用提供可信身份、授权逻辑和允许返回的字段。 |
| 运行普通服务或 Job | 内置 AI 默认开启。给 `serverStart` 传入 `aiRuntime: false`，或在 Job 选项里设置 `bootstrap.aiRuntime: false`，即可跳过内置运行时。安装依赖保持不变。 |
| 接入业务 Agent | 将已授权的操作封装为 [Skill](https://fsiaonma.github.io/elpis/#ai/skill.md)。内置 LangGraph 运行时负责调度工具和记录执行过程。 |

仅在显式调用内置 Sandbox 执行登记任务时，才需要本机 Docker 和已审核的镜像。失败时禁止回退到宿主机执行。

<details>
<summary>可选示例 · 从 Job 运行一个 Agent</summary>


在[已配置 TypeScript 的应用](https://fsiaonma.github.io/elpis/#guide/quick-start.md)中，按指南配置 [MockProvider](https://fsiaonma.github.io/elpis/#ai/llm.md)，保留内置 AI 运行时。下面的最小 Agent 不调用工具，可以离线验证。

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

## 升级与验证

- **从 2.2.0 升级**时，先看[版本差异](./CHANGELOG.md)和[迁移与回退指南](./docs/guide/upgrade-3.0.md)。非本地环境开放内置 AI 接口前需配置 `ai.access`。使用离线包 `fsiaonma-elpis-3.0.0.tgz` 时，请先核对正式版完整性摘要。
- **评估是否采用**时，参考[工程基准与适用范围](./docs/guide/benchmark-3.0.md)。现有实验尚未证实更强的模型能带来更大的收益。
- **参与框架开发**时，建议使用 Node.js 22.x 的 22.22.3 及以上版本，或 24.x 的 24.15.0 及以上版本。依次执行 `npm ci`、`npm run build`、`npm test`。参阅[仓库结构](https://fsiaonma.github.io/elpis/#guide/structure.md)和[开发记录](https://github.com/fsiaonma/elpis/tree/main/sdd)。
- **维护更早的版本**可查阅 [2.2 升级指南](./docs/guide/upgrade-2.2.md)。

[参与贡献](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [私下报告安全问题](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md)
