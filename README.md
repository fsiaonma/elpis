<div align="center">

<img src="./docs/assets/favicon.svg" width="80" height="80" alt="Elpis logo" />

# Elpis

**The full-stack framework for admin systems and the AI agents that work inside them.**

NestJS on the server, Vite + Vue 3 in the browser, and a LangGraph agent runtime in the same process.<br />
You write modules, configuration and agents. Elpis scans, assembles, builds and runs them.

[![npm version](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![npm downloads](https://img.shields.io/npm/dm/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![GitHub stars](https://img.shields.io/github/stars/fsiaonma/elpis?color=ff9a3d)](https://github.com/fsiaonma/elpis)
[![Docs](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis/pages.yml?branch=main&label=docs)](https://github.com/fsiaonma/elpis/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.12%2B-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-e0234e?logo=nestjs&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-3-4fc08d?logo=vue.js&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-runtime-1c3c3c?logo=langchain&logoColor=white)

**English** · [简体中文](./README.zh-CN.md)

<b><a href="https://fsiaonma.github.io/elpis/">Website & Docs</a></b> ·
<a href="#quick-start">Quick Start</a> ·
<a href="#elpis-harness">Elpis Harness</a> ·
<a href="#elpis-apps">Elpis Apps</a> ·
<a href="#why-elpis">Why Elpis</a> ·
<a href="#architecture">Architecture</a> ·
<a href="./CHANGELOG.md">Changelog</a>

</div>

---

## Ecosystem

Elpis is the framework. Around it are five engineering tools for building agents you can check, and eight applications that show what it can build. Each project has its own repository and runs independently.

**Official website:** <https://fsiaonma.github.io/elpis/> (documentation in Chinese)

### Elpis Harness

Understand the code, run the task, watch the run, judge the result.

| Project | What it does | Links |
|---|---|---|
| **RepoMap** | Turns a repository into an onboarding report whose claims cite lines of code | [Website](https://fsiaonma.github.io/elpis-repomap/) · [Demo](https://fsiaonma.github.io/elpis-repomap/gallery/) · [GitHub](https://github.com/fsiaonma/elpis-repomap) |
| **Context** | Builds an evidence-backed knowledge dossier: structure, rules and design decisions | [Website](https://fsiaonma.github.io/elpis-context/) · [Demo](https://fsiaonma.github.io/elpis-context/gallery/) · [GitHub](https://github.com/fsiaonma/elpis-context) |
| **Sandbox** | Runs registered agent tasks in disposable Linux containers with fixed limits | [Website](https://fsiaonma.github.io/elpis-sandbox/) · [Demo](https://fsiaonma.github.io/elpis-sandbox/demo/) · [GitHub](https://github.com/fsiaonma/elpis-sandbox) |
| **Observe** | Stores and visualizes agent and RAG traces, from plan to final answer | [Website](https://fsiaonma.github.io/elpis-observe/) · [Demo](https://fsiaonma.github.io/elpis-observe/demo/) · [GitHub](https://github.com/fsiaonma/elpis-observe) |
| **Eval** | Compares agent runs against assertions and evaluates RAG knowledge bases | [Website](https://fsiaonma.github.io/elpis-eval/) · [Demo](https://fsiaonma.github.io/elpis-eval/demo/) · [GitHub](https://github.com/fsiaonma/elpis-eval) |

**See all five work on one bug:** <a href="https://fsiaonma.github.io/elpis/harness/index.html#/en">interactive demo</a> (synthetic data) · [run it locally](https://github.com/fsiaonma/elpis/blob/main/examples/harness-integration/README.md) · [integration guide](https://fsiaonma.github.io/elpis/#guide/harness-integration.md) (Chinese)

### Elpis Apps

| App | What it does | Links |
|---|---|---|
| **Resume Studio** | Profiles a résumé on six dimensions and ranks matching jobs. Also the sample repository for Elpis | [Website](https://fsiaonma.github.io/elpis-demo/) · [Demo](https://fsiaonma.github.io/elpis-demo/resume-studio/) · [GitHub](https://github.com/fsiaonma/elpis-demo) |
| **Elpis RAG** | Self-hosted knowledge base with cited answers and retrieval testing | [Website](https://fsiaonma.github.io/elpis-rag/) · [Demo](https://fsiaonma.github.io/elpis-rag/demo/) · [GitHub](https://github.com/fsiaonma/elpis-rag) |
| **Elpis Lens** | An agent that uses your web product, then reports friction and reproducible bugs | [Website](https://fsiaonma.github.io/elpis-lens/) · [Demo](https://fsiaonma.github.io/elpis-lens/demo/) · [GitHub](https://github.com/fsiaonma/elpis-lens) |
| **AI Radar** | Tracks AI news and revises its career insights as evidence changes | [Live site](https://fsiaonma.github.io/elpis-radar/) · [GitHub](https://github.com/fsiaonma/elpis-radar) |
| **FitRoom** | Furnishes a room from one sentence, at real dimensions | [Website](https://fsiaonma.github.io/elpis-fitroom/) · [Demo](https://fsiaonma.github.io/elpis-fitroom/demo/) · [GitHub](https://github.com/fsiaonma/elpis-fitroom) |
| **Wayplay** | Turns one sentence into a day-by-day trip on a map | [Website](https://fsiaonma.github.io/elpis-wayplay/) · [Demo](https://fsiaonma.github.io/elpis-wayplay/demo/) · [GitHub](https://github.com/fsiaonma/elpis-wayplay) |
| **Careermap** | A 2.5D sandbox for rehearsing career decisions | [Website](https://fsiaonma.github.io/elpis-careermap/) · [Demo](https://fsiaonma.github.io/elpis-careermap/demo/) · [GitHub](https://github.com/fsiaonma/elpis-careermap) |
| **Playlab** | Turns any principle into an interactive explainer | [Website](https://fsiaonma.github.io/elpis-playlab/) · [Demo](https://fsiaonma.github.io/elpis-playlab/demo/) · [GitHub](https://github.com/fsiaonma/elpis-playlab) |

## Quick Start

You need Node.js 20.19+ (20.x) or 22.12+, npm 9+, and an API key for any OpenAI-compatible model that supports tool calling. No database is required. Commands below are for macOS and Linux.

### 1. Create a project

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

### 2. Write a skill and an agent

A skill is a typed function the model can call. `app/skills/order.skill.ts`

```ts
import type { SkillDefinition } from '@fsiaonma/elpis';

const getOrder: SkillDefinition = {
  name: 'get_order',
  description: 'Look up the status of an order by its id',
  inputSchema: {
    type: 'object',
    properties: { id: { type: 'string' } },
    required: ['id'],
  },
  async execute(input) {
    const { id } = input as { id: string };
    return { id, status: 'shipped', eta: '2 days' }; // query your own data here
  },
};

export default getOrder;
```

An agent is a prompt plus the names of what it may use. `app/agents/assistant.agent.ts`

```ts
import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'assistant',
  skills: ['get_order'],
  tools: [],
  prompt: 'You are a support assistant. Look up real order data before you answer.',
};

export default agent;
```

### 3. Configure and start

`config/config.default.js`

```js
module.exports = {
  ai: {
    llm: {
      default: 'main',
      models: {
        main: {
          provider: 'openai-compatible',
          baseURL: 'https://api.openai.com/v1', // or any compatible endpoint
          model: 'gpt-4o-mini',
          apiKey: process.env.OPENAI_API_KEY,
        },
      },
    },
  },
  // Lets curl call this endpoint without a signature. For local trials only.
  apiSignVerify: { whiteList: ['/api/ai/agent/run'] },
};
```

`server.js`

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  locale: 'en',
  homePage: '/view/dashboard/schema?proj_key=demo&key=product', // built in the next section
});
```

```bash
export OPENAI_API_KEY=your-key
npx tsc && IP=127.0.0.1 node server.js
```

### 4. Ask it something

```bash
curl http://127.0.0.1:8080/api/ai/agent/run \
  -H 'Content-Type: application/json' \
  -d '{"agent":"assistant","input":"Where is order 1024?"}'
```

The response holds the answer in `data.output`, every step the agent took in `data.steps`, and a `data.runId` for fetching the trace later. Use `/api/ai/agent/run/stream` to receive the same steps as server-sent events.

## Add an Admin Page

One configuration file produces the search bar, the table and the form.

<img src="./docs/assets/schema-page.en.png" alt="A product page with search, table and pagination, generated from the configuration below" width="100%" />

<sub>A real page rendered from the code below, right after saving a new product.</sub>

<details>
<summary><b>Show the code: one model, one project, one Nest module</b></summary>

<br />

Describe the page. `model/shop/model.js`

```js
const input = { comType: 'input' };
const number = { comType: 'inputNumber' };

module.exports = {
  model: 'dashboard',
  name: 'Shop',
  menu: [{
    key: 'product',
    name: 'Products',
    menuType: 'module',
    moduleType: 'schema',
    schemaConfig: {
      api: '/api/proj/product',
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', label: 'ID', tableOption: { width: 120 } },
          name: {
            type: 'string', label: 'Name', maxLength: 40,
            tableOption: {},         // a table column
            searchOption: input,     // a search field
            createFormOption: input, // a form field
          },
          price: {
            type: 'number', label: 'Price', minimum: 0,
            tableOption: { toFixed: 2 },
            createFormOption: number,
          },
        },
        required: ['name'],
      },
      tableConfig: {
        headerButtons: [{
          label: 'New product', type: 'primary',
          eventKey: 'showComponent', eventOption: { comName: 'createForm' },
        }],
      },
      componentConfig: { createForm: { title: 'New product', saveBtnText: 'Save' } },
    },
  }],
};
```

Create a project that inherits it. `model/shop/project/demo.js`

```js
module.exports = { name: 'Demo shop', homePage: '/schema?proj_key=demo&key=product' };
```

Serve the data. Elpis finds this file by its name. `app/modules/product/product.module.ts`

```ts
import { Body, Controller, Get, Module, Post, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';

const products = [
  { id: '1', name: 'Mechanical keyboard', price: 89 },
  { id: '2', name: 'USB-C dock', price: 129.5 },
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

Build the front end. `build.js`

```js
const { frontendBuild } = require('@fsiaonma/elpis');

frontendBuild(process.env._ENV || 'local');
```

</details>

Run the two processes in separate terminals, then open <http://127.0.0.1:8080>.

```bash
node build.js                              # Vite dev server with HMR
npx tsc && IP=127.0.0.1 node server.js     # Nest server
```

Edit, detail and delete follow the same pattern. See [schema-view](https://fsiaonma.github.io/elpis/#frontend/schema-view.md) for every option, and the [full project setup](https://fsiaonma.github.io/elpis/#guide/quick-start.md) for watch mode and npm scripts.

## Why Elpis

A product that needs both an admin system and agents usually joins two stacks, two configurations and two deployments. Elpis makes them one.

| | Joining separate stacks | With Elpis |
|---|---|---|
| **Registration** | Import and wire up each module, page, agent and tool | Put the file in the agreed directory. It is found at startup |
| **Admin pages** | Write a table, search bar and forms for every resource | Declare each field once and say where it appears |
| **Many clients or business lines** | Copy the project, then maintain the copies | Projects inherit a model and override only what differs |
| **Agents and business logic** | Call across services | Share a process, configuration and Nest services |
| **What the agent did** | Piece it together from logs | Typed steps with timing, streamed live and saved as a trace |
| **Changing model or storage** | Rewrite the integration | Change configuration, or supply your own class |

### What's included

| Area | Capabilities |
|---|---|
| **Server** | Module scanning, validation, request signing, one error format, project isolation, layered configuration, one-off jobs |
| **Front end** | Schema-driven pages, four menu types, model and project inheritance, five extension files, Chinese and English interface |
| **Agents** | Skills, tools, MCP over stdio and HTTP, RAG, multi-turn threads, multi-agent delegation, SSE streaming |
| **Safety and quality** | Input guardrails, optional argument validation, traces, eval assertions, feedback-to-regression cases, external sandbox adapter |

## Architecture

<img src="./docs/assets/architecture.en.svg" alt="Elpis architecture: your repository on top, the framework in the middle, infrastructure below" width="100%" />

### Technology

| Layer | Choice | Role |
|---|---|---|
| Server | NestJS 12 · Express 5 | Dependency injection, modules, guards, pipes, filters |
| Front end | Vue 3 · Element Plus · Pinia · Vite 8 | Multi-page build and schema-driven UI |
| Agent runtime | LangGraph · LangChain Core | The plan, execute, observe state graph |
| Models | OpenAI-compatible API, or your own `LlmProvider` | Chat and tool calling |
| Validation | class-validator · Ajv | DTOs, form schemas and tool arguments |
| Storage | Local files by default. MySQL through Knex and Qdrant are optional | Business data, memory, traces, vectors |

### How an agent runs

<img src="./docs/assets/agent-loop.en.svg" alt="Agent loop: guardrail, plan, execute, observe, final" width="100%" />

1. **Guardrail** checks the input before any model call.
2. **Plan** sends the prompt, history and available tools to the model.
3. **Execute** runs the calls the model asked for, in parallel. A failed call goes back to the model as a result.
4. **Observe** adds the results to the context and returns to plan.
5. **Final** ends the run when the model stops calling tools or reaches `maxIterations` (5 by default).

Delegation through `invoke_agent` uses the same loop, with cycle detection and a depth limit (2 by default).

### Design decisions

| Decision | Benefit | Cost |
|---|---|---|
| Convention over registration | Adding a feature means adding a file | Names and directories must follow the rules |
| Load compiled `dist/` files | No TypeScript loader in production | A compile step before starting |
| Run agents inside the Nest process | Direct access to services, one deployment | Agents and APIs share process resources |
| Store in files by default | Start without a database | Choose shared storage before running several instances |
| Keep Harness tools separate | A smaller framework, and tools that work alone | More services to run if you want them all |

### What you can replace

| Part | How |
|---|---|
| Language model, embedding | `use` in `ai.llm` or `ai.embedding`, with your own provider class |
| Conversation memory | `ai.store.memory.use`, with a `MemoryStore` class |
| Vector store | `ai.store.vector`: local file or Qdrant |
| Tools | `ToolRegistryService.register()` in a Nest service, or an MCP server |
| Pages and form controls | Files at agreed paths. See the [extension points](https://fsiaonma.github.io/elpis/#frontend/extension.md) |

## Project Structure

```text
my-app/
├── app/
│   ├── modules/     *.module.ts    Nest modules
│   ├── agents/      *.agent.ts     Agents
│   ├── skills/      *.skill.ts     Skills
│   ├── jobs/        *.job.ts       One-off jobs
│   └── pages/       entry.*.js     Custom pages and extensions
├── model/           model.js, project/*.js
├── config/          config.{default,local,beta,prod}.js
├── server.js        serverStart()
└── build.js         frontendBuild()
```

`_ENV` (`local`, `beta` or `production`) selects the file merged over `config.default.js`. Keep `node_modules`, `dist`, `logs`, `.elpis`, `app/public/dist` and `config/config.local.js` out of Git.

## Run a Job

Run an agent from CI, cron or a terminal without opening a port. `app/jobs/digest.job.ts`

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

jobStart('digest', { input: 'Where is order 1024?', timeoutMs: 60000 })
  .then((result) => console.log(result.output))
  .catch((error) => { console.error(error); process.exitCode = 1; });
```

```bash
npx tsc && node job.js
```

`get` returns any Nest provider. Pass `signal` on to long-running work, since cancellation is cooperative. See the [job guide](https://fsiaonma.github.io/elpis/#server/job.md).

## HTTP API

| Endpoint | Purpose |
|---|---|
| `POST /api/ai/agent/run` | Run an agent and return the result |
| `POST /api/ai/agent/run/stream` | Run an agent and stream `step`, `delta` and `done` events |
| `GET /api/ai/trace/:runId` | Fetch the full trace of a run |
| `GET /api/ai/agent/list` · `GET /api/ai/tool/list` | List registered agents and tools |
| `GET /api/project` · `GET /api/project/list` | Read project configuration |

Paths containing `/api` need a request signature. Pages add it through `$curl`. The [request pipeline](https://fsiaonma.github.io/elpis/#server/pipeline.md) guide covers signing, the allowlist and error codes.

## Deploy to Production

```bash
_ENV=production node build.js              # build the front end
npx tsc && _ENV=production node server.js  # reads config/config.prod.js
```

The server listens on `0.0.0.0:8080`. Set `PORT` and `IP` to change that. A failed front-end build exits with a non-zero code, so CI can stop there.

**Before you go live:**

- [ ] Add sign-in and permissions. The [auth guide](https://fsiaonma.github.io/elpis/#server/auth.md) has a guard to start from.
- [ ] Remove the trial entry from `apiSignVerify.whiteList`.
- [ ] Keep API keys in environment variables.
- [ ] Move memory and vectors to shared storage if you run more than one instance.
- [ ] Set guardrail rules and turn on `ai.guardrail.validateArguments`.

## Documentation

The documentation is in Chinese.

| Start | Front end | Server | Agents |
|---|---|---|---|
| [Quick start](https://fsiaonma.github.io/elpis/#guide/quick-start.md) | [Model and project](https://fsiaonma.github.io/elpis/#frontend/model.md) | [Controllers](https://fsiaonma.github.io/elpis/#server/controller.md) | [Overview](https://fsiaonma.github.io/elpis/#ai/overview.md) |
| [Structure](https://fsiaonma.github.io/elpis/#guide/structure.md) | [Menus](https://fsiaonma.github.io/elpis/#frontend/menu.md) | [Services](https://fsiaonma.github.io/elpis/#server/service.md) | [MCP](https://fsiaonma.github.io/elpis/#ai/mcp.md) |
| [Configuration](https://fsiaonma.github.io/elpis/#guide/config.md) | [Schema pages](https://fsiaonma.github.io/elpis/#frontend/schema-view.md) | [Validation](https://fsiaonma.github.io/elpis/#server/dto.md) | [RAG](https://fsiaonma.github.io/elpis/#ai/rag.md) |
| [Deployment](https://fsiaonma.github.io/elpis/#guide/dev-deploy.md) | [Components](https://fsiaonma.github.io/elpis/#frontend/components.md) | [Built-in APIs](https://fsiaonma.github.io/elpis/#server/builtin-api.md) | [Trace and eval](https://fsiaonma.github.io/elpis/#ai/trace-eval.md) |

Upgrading from 2.1? Read the [changelog](./CHANGELOG.md) and the [2.2 upgrade guide](./docs/guide/upgrade-2.2.md).

## FAQ

<details>
<summary><b>Do I have to use the agents, or the admin UI?</b></summary>

No. Without agent files and a model, Elpis is an admin framework. Without `model/` and a front-end build, it is an agent server.
</details>

<details>
<summary><b>Which models can I use?</b></summary>

Any service with an OpenAI-compatible API, including local ones such as Ollama. The model must support tool calling to use skills and tools. For other protocols, write an `LlmProvider`.
</details>

<details>
<summary><b>Does a schema page generate the backend too?</b></summary>

No. It generates the interface and expects a fixed set of endpoints, which you write as an ordinary Nest controller.
</details>

<details>
<summary><b>Do I need the Harness projects?</b></summary>

No. Tracing, assertions and the sandbox adapter are in the framework. The Harness projects add platforms on top of them.
</details>

<details>
<summary><b>Does Elpis isolate code that agents run?</b></summary>

Not by itself. `runInSandbox` limits the wait and requests cleanup. Isolation comes from the service behind your adapter, such as Elpis Sandbox.
</details>

## Contributing

Issues and pull requests are welcome. For a large change, open an [issue](https://github.com/fsiaonma/elpis/issues) first so the design can be agreed.

```bash
git clone https://github.com/fsiaonma/elpis.git
cd elpis
npm install
npm run build        # tests read dist/, so build first
npm test
npm run lint
```

1. Create a branch and add a test that covers the change.
2. Keep public exports, configuration, HTTP and SSE formats backward compatible.
3. Run `npm run docs:build` if you edited `docs/`.
4. Write commit messages as `type: subject`, for example `fix: keep trace steps on abort`.

Design documents for each stage are in [`sdd/`](https://github.com/fsiaonma/elpis/tree/main/sdd) (Chinese). To try a local build in your own project, see the `npm link` notes in the [quick start guide](https://fsiaonma.github.io/elpis/#guide/quick-start.md).

## Security

- **The request signature is not authentication.** Its key is public in this repository and is sent to the browser. Protect your data with sign-in and permissions.
- **Guardrails are one layer.** They match keywords and patterns, and can validate arguments. Skills and tools must still check what the caller is allowed to do.

Found a vulnerability? Open an [issue](https://github.com/fsiaonma/elpis/issues) asking for a private contact, and leave the details out of it.

## Community

- **Questions and bugs:** [GitHub Issues](https://github.com/fsiaonma/elpis/issues). Include your Elpis and Node.js versions and steps to reproduce.
- **Built something with Elpis?** Open a pull request to add it to this page.
- **Find it useful?** A star helps other people discover the project.

<a href="https://star-history.com/#fsiaonma/elpis&Date">
  <img src="https://api.star-history.com/svg?repos=fsiaonma/elpis&type=Date" alt="Star history of fsiaonma/elpis" width="600" />
</a>

## Acknowledgements

Elpis builds on [NestJS](https://nestjs.com/), [Vue](https://vuejs.org/), [Vite](https://vite.dev/), [Element Plus](https://element-plus.org/), [LangGraph](https://github.com/langchain-ai/langgraphjs) and the [Model Context Protocol](https://modelcontextprotocol.io/). Thank you to their maintainers.

## License

Released under the [MIT License](./LICENSE). You may use, modify and distribute Elpis, including commercially, as long as you keep the copyright and license notice.

Copyright © 2026 哲玄 (fsiaonma). Other Elpis projects are licensed separately. Check each repository.
