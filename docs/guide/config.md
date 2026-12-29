# 配置

首次创建应用先看[快速开始](#guide/quick-start.md)。使用内置 AI 接口时，按[受信身份与授权](#ai/api.md#接入受信身份)配置 `ai.access`。下文按需查阅。

## 合并顺序

配置按下面顺序深度合并，后者覆盖前者（数组整体替换）：

1. 框架 `elpis/config/config.default.js`
2. 业务 `config/config.default.js`
3. 业务环境配置，由环境变量 `_ENV` 决定：

| `_ENV` | 文件 |
| --- | --- |
| `local` | `config/config.local.js` |
| `beta` | `config/config.beta.js` |
| `production` | `config/config.prod.js` |

4. `serverStart(options)` 传入的 `name`、`homePage`（`locale` 只用于前端界面语言，见 [页面入口](#frontend/entry.md)）

## 选择启动哪些模块

从 Elpis 3.0 起，只提供业务接口或页面的应用可在启动时关闭内置 AI 运行时。使用根入口导出的 `BootstrapOptions` 描述启动选项。

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({ name: 'Orders', homePage: '/view/orders', aiRuntime: false })
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
```

- `aiRuntime` 仅作用于这次启动。省略或传 `true` 沿用默认 AI 装配。传字符串 `'false'`、数字或 `null` 会在扫描业务模块前报错。启动时请显式转换并校验环境变量。
- 框架在创建 Nest 上下文之前读取该选项。放进 `config.default.js`、`config.ai` 或请求体都不能切换模块。一次性任务用 [Job 的 bootstrap 选项](#server/job.md)。
- 关闭时保留业务模块、页面、项目服务、路由回退和签名校验。内置 AI 控制器、Agent、Skill、工具、MCP 和默认存储不会初始化。对带 Skill 的能力执行 `queryCapability` 时，未装配的注册表对应 `registration: 'unknown'` 和 `agents: null`。
- 配置文件与业务模块仍会执行。业务显式导入 `RagModule` 会装配检索和向量存储，继续使用 `ai.embedding` 和 `ai.store.vector`。检索不会附带初始化记忆和 Trace。

## 读取配置

在任何 Provider 中注入 `ConfigService`：

```ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';

@Injectable()
export class PayService {
  constructor(private readonly config: ConfigService) {}

  getGateway() {
    // 支持点路径
    const url = this.config.get('pay.gateway') as string;
    const env = this.config.isProduction() ? 'prod' : 'test';
    return { url, env };
  }
}
```

| 方法 | 说明 |
| --- | --- |
| `get(key)` | 读取配置，支持 `a.b.c` 点路径 |
| `isLocal()` / `isBeta()` / `isProduction()` | 判断当前 `_ENV` |
| `getBootstrapOptions()` | 读取本次 Server 或 Job 的原始启动选项 |

## 完整配置参考

```js
module.exports = {
  name: 'my-app',

  // 数据库（knex 配置，不配则 DatabaseProvider.db 为 undefined）
  db: {
    client: 'mysql2',
    connection: {
      host: 'localhost',
      port: 3306,
      database: 'my_db',
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    },
    pool: { min: 5, max: 20 },
  },

  // 接口签名白名单
  apiSignVerify: {
    whiteList: ['/api/auth/logout'],
  },

  ai: {
    llm: {
      default: 'qwen',
      models: {
        qwen: {
          provider: 'openai-compatible',
          baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
          model: 'qwen-plus',
          apiKey: process.env.QWEN_API_KEY,
        },
      },
    },
    embedding: { default: 'qwen', models: { /* 同 llm */ } },
    runtime: { maxIterations: 5, maxDelegationDepth: 2 },
    agent: { threadEnabled: true },
    store: {
      trace: './data/trace',
      vector: { driver: 'file', path: './data/vector' },
      memory: { path: './data/memory', maxTurns: 20 }, // 可用 use 指定 MemoryStore 类
    },
    rag: {
      chunk: { size: 800, overlap: 100 },
      topK: 5,
      tool: { name: 'retrieve', description: '从私有知识库检索' },
    },
    mcp: { enabled: true, servers: [] },
    guardrail: { blockedKeywords: [], blockedPatterns: [], validateArguments: false },
    eval: {
      casesGlob: 'dist/eval/*.cases.js',
      reportPath: './data/eval/report.json',
      apiBase: 'http://localhost:8080/api/ai',
    },
  },
};
```

各 AI 配置项的含义见 [LLM 接入](#ai/llm.md)、[记忆与多轮对话](#ai/memory.md)、[RAG](#ai/rag.md)、[MCP](#ai/mcp.md) 等章节。

> apiKey、数据库密码等敏感信息不要提交到仓库，推荐写在 `config.local.js`（加入 `.gitignore`）或通过 `process.env` 读取。

## 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `_ENV` | — | `local` / `beta` / `production`，决定配置文件与前端构建模式 |
| `PORT` | `8080` | 服务端口 |
| `IP` | `0.0.0.0` | 监听地址 |
