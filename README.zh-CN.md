<div align="center">

<img src="./docs/assets/favicon.svg" width="68" height="68" alt="Elpis" />

# Elpis

**面向 AI 编程助手的全栈框架，让 AI 开发和维护传统系统与 AI 应用。**

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)](https://nodejs.org/)
[![MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

[English](./README.md) · **简体中文** · [官网文档](https://fsiaonma.github.io/elpis/) · [从 2.2 升级](./docs/guide/upgrade-3.0.md) · [更新日志](./CHANGELOG.md)

</div>

让 AI 改一段库存查询代码，你会关心三件事。**哪些地方用到了它？调用者有权查这个仓库吗？助手报出的库存，真的从系统里读到了吗？**

Elpis 把一项业务的规则、实现和测试关联起来。改动前，编程助手能查到这些依据。运行时，普通服务和 Agent 可以共用同一套授权和字段筛选逻辑。改动后，你可以分别核对实际取数和最终回答。

## 不用模型密钥，先跑一次库存验收

准备 Node.js **22.12.0+** 和 npm，在空目录执行。随包的[库存示例](./examples/stock/README.md)使用合成数据和固定模型，在本机运行普通服务和真实的 Agent 调度流程，无需数据库或 Docker。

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

| 关键输出 | 验证了什么 |
| --- | --- |
| `stock.read OK` | 拒绝访问时读取次数为零。授权后只返回商品编号和数量，成本留在服务端。 |
| `stock.read failed -> succeeded` | 第一版助手两次都说“已完成”。实际第一次被拒绝，第二次才获准读取。 |
| `stock.read answer-mismatch -> passed (fixed)` | 两个版本都查到了 A1，只有修复版正确回答了库存数量 7。 |

CLI 核对文件引用，两个脚本验证业务行为。继续阅读 [AI 接手指南](./docs/guide/ai-maintenance.md)，了解怎样追踪调用方、核对运行时绑定和比较修复前后的记录。

## 根据你的项目选择入口

| 想做什么 | 从哪里开始 |
| --- | --- |
| 开发 Web 应用 | 用 NestJS 和 TypeScript [写第一个接口](https://fsiaonma.github.io/elpis/#guide/quick-start.md)，再用 Vite 接入 [Vue 页面](https://fsiaonma.github.io/elpis/#frontend/entry.md)。 |
| 复用一条业务规则 | 从 `@fsiaonma/elpis/core` 导入 `loadCapabilityDefinition` 和 `bindCapability`。应用提供可信身份、授权逻辑和允许返回的字段。 |
| 运行普通服务或 Job | 内置 AI 默认开启。给 `serverStart` 传入 `aiRuntime: false`，或在 Job 选项里设置 `bootstrap.aiRuntime: false`，即可跳过内置运行时。安装依赖保持不变。 |
| 接入业务 Agent | 将已授权的操作封装为 [Skill](https://fsiaonma.github.io/elpis/#ai/skill.md)。内置 LangGraph 运行时负责调度工具和记录执行过程。 |

**安装一个 npm 包即可使用五项能力。** 用 RepoMap 查调用方，用 Context 查业务依据，用 Observe 复核运行记录，用 Eval 做回归检查。[Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md) 只在显式调用时执行已登记的任务。内置执行器需要本机 Docker 和已审核的镜像，失败时禁止回退到宿主机执行。

## 从 Job 运行一个 Agent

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

## 升级与验证

- **从 2.2.0 升级**时，先看[版本差异](./CHANGELOG.md)和[迁移与回退指南](./docs/guide/upgrade-3.0.md)。非本地环境开放内置 AI 接口前需配置 `ai.access`。使用离线包 `fsiaonma-elpis-3.0.0.tgz` 时，请先核对正式版完整性摘要。
- **评估是否采用**时，参考[工程基准与适用范围](./docs/guide/benchmark-3.0.md)。现有实验尚未证实更强的模型能带来更大的收益。
- **参与框架开发**时，建议使用 Node.js 22.x 的 22.22.3 及以上版本，或 24.x 的 24.15.0 及以上版本。依次执行 `npm ci`、`npm run build`、`npm test`。参阅[仓库结构](https://fsiaonma.github.io/elpis/#guide/structure.md)和[开发记录](https://github.com/fsiaonma/elpis/tree/main/sdd)。
- **维护更早的版本**可查阅 [2.2 升级指南](./docs/guide/upgrade-2.2.md)。
