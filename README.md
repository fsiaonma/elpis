<div align="center">

<img src="./docs/assets/favicon.svg" width="80" height="80" alt="Elpis logo" />

# Elpis

**A full-stack framework for AI coding agents to build and maintain traditional systems and AI applications.**

Find business rules, trace callers and check changes against real executions and independent tests.<br />
Traditional services need no model key. Applications can use NestJS, Vite, Vue 3 and LangGraph agents.

[![npm version](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![npm downloads](https://img.shields.io/npm/dm/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![GitHub stars](https://img.shields.io/github/stars/fsiaonma/elpis?color=ff9a3d)](https://github.com/fsiaonma/elpis)
[![Docs](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis/pages.yml?branch=main&label=docs)](https://github.com/fsiaonma/elpis/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933?logo=node.js&logoColor=white)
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

## Install Elpis 3.0

**Elpis 3.0.0** brings business rules, execution records and regression checks into one package. The commands below install and pin [the npm release](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.0.0). See [migration and rollback](./docs/guide/upgrade-3.0.md).

Database users should test the jump from Knex 0.19 to 3.3 in a disposable copy. Check typed queries, native promises, transaction rollback and connection cleanup. Applications that import Knex directly must review their own dependencies and lockfile.

Start in an empty directory. This example uses synthetic inventory and a fixed model response. No API key, database or Docker is required.

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
cd stock
../node_modules/.bin/elpis capability show stock.read
node check.js
node agent.js
```

For offline installation, verify `fsiaonma-elpis-3.0.0.tgz` against the SHA-512 in the [upgrade guide](./docs/guide/upgrade-3.0.md) before installing it.

The service uses `@fsiaonma/elpis/core` to load its declaration, authorize the caller and select public fields. The agent calls the same code through a Skill. The first version reports success even when access is denied. The second uses the tool result. The example checks the actual read, public fields and full answer against a reviewed rule. See the [inventory example](./examples/stock/README.md), [AI maintenance guide](./docs/guide/ai-maintenance.md) and [benchmark limits](./docs/guide/benchmark-3.0.md).

With Elpis 3.0, a traditional web service can call `serverStart({ aiRuntime: false })`. A standalone job can call `jobStart('report', { bootstrap: { aiRuntime: false } })`. Each choice applies to that application context. This skips built-in AI routes, Agent and Skill discovery, MCP and idle stores. Existing applications keep AI enabled by default. The installed dependencies stay the same.

**Before upgrading from 2.2**, configure `ai.access` for non-local AI HTTP requests. Check projected answers, scoped threads and Trace visibility with your actual client. Keep the original lockfile and a tested rollback. The AI runtime now uses LangChain and LangGraph 1.x and Zod 4. Check your application's own dependency tree and run `npm audit --omit=dev`. Test Chat Completions, tool calls and embeddings against your gateway before rollout.

In [48 independent one-shot trials](./docs/guide/benchmark-3.0.md) on synthetic maintenance tasks, 16 submissions passed. The trials did not establish that Elpis adds more value as model capability increases.

## Ecosystem

Elpis 3.0 ships all five Harness capabilities in `@fsiaonma/elpis`. The separate Harness projects are retained for historical reference and no longer maintained. No sibling checkout or external Harness service is required.

### Elpis Harness

- **RepoMap** locates direct imports of a capability in the source directories you select.
- **Context** checks citations in rules, decisions and tests and returns the lines relevant to a maintenance task.
- **Observe** identifies the Skill, child run, deployment revision and execution error associated with a run ID.
- **Eval** checks execution, business results and answers against one reviewed expectation across revisions.
- **Sandbox** includes task registration, input authorization, container execution and cleanup receipts. Only explicit calls use local Docker.

In this checkout, run `npm run build`, then `node dist/cli.js capability snapshot --check` to verify the example. Rescan the selected source directories with `node dist/cli.js capability impact project.query --strict`.

### Elpis Apps

- **Resume Studio**: <https://github.com/fsiaonma/elpis-demo> · [Website](https://fsiaonma.github.io/elpis-demo/) · [Demo](https://fsiaonma.github.io/elpis-demo/resume-studio/)
  - Profiles a résumé on six dimensions and ranks matching jobs. Also the Elpis sample repository
- **Elpis RAG**: <https://github.com/fsiaonma/elpis-rag> · [Website](https://fsiaonma.github.io/elpis-rag/) · [Demo](https://fsiaonma.github.io/elpis-rag/demo/)
  - Self-hosted knowledge base with cited answers and retrieval testing
- **Elpis Lens**: <https://github.com/fsiaonma/elpis-lens> · [Website](https://fsiaonma.github.io/elpis-lens/) · [Demo](https://fsiaonma.github.io/elpis-lens/demo/)
  - An agent that uses your web product, then reports friction and reproducible bugs
- **AI Radar**: <https://github.com/fsiaonma/elpis-radar> · [Live site](https://fsiaonma.github.io/elpis-radar/)
  - Tracks AI news and revises its career insights as evidence changes
- **FitRoom**: <https://github.com/fsiaonma/elpis-fitroom> · [Website](https://fsiaonma.github.io/elpis-fitroom/) · [Demo](https://fsiaonma.github.io/elpis-fitroom/demo/)
  - Furnishes a room from one sentence, at real dimensions
- **Wayplay**: <https://github.com/fsiaonma/elpis-wayplay> · [Website](https://fsiaonma.github.io/elpis-wayplay/) · [Demo](https://fsiaonma.github.io/elpis-wayplay/demo/)
  - Turns one sentence into a day-by-day trip on a map
- **Careermap**: <https://github.com/fsiaonma/elpis-careermap> · [Website](https://fsiaonma.github.io/elpis-careermap/) · [Demo](https://fsiaonma.github.io/elpis-careermap/demo/)
  - A 2.5D sandbox for rehearsing career decisions
- **Playlab**: <https://github.com/fsiaonma/elpis-playlab> · [Website](https://fsiaonma.github.io/elpis-playlab/) · [Demo](https://fsiaonma.github.io/elpis-playlab/demo/)
  - Turns any principle into an interactive explainer

## Quick Start

- Elpis 3.0 applications require Node.js 22.12.0 or later and use npm 9+. To build Elpis from the locked source tree, use Node 22.x from 22.22.3 or Node 24.x from 24.15.0.
- The online agent below uses an API key for an OpenAI-compatible model with tool calling. The CLI, traditional services and the offline example above need no model key.
- No database. The commands below are for macOS and Linux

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
npx tsc && _ENV=local IP=127.0.0.1 node server.js
```

### 4. Ask it something

```bash
curl http://127.0.0.1:8080/api/ai/agent/run \
  -H 'Content-Type: application/json' \
  -d '{"agent":"assistant","input":"Where is order 1024?"}'
```

- `data.output`: the answer
- `data.steps` contains a public summary of the execution
- `data.runId` identifies the run for server-side review

Use the local single-turn demo only on a trusted machine with public sample data. Outside local mode, [configure ai.access](./docs/guide/upgrade-3.0.md) to resolve authenticated callers, isolate conversations, check permissions and filter answers.

For server-sent events, call `/api/ai/agent/run/stream` instead.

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
npx tsc && _ENV=local IP=127.0.0.1 node server.js     # Nest server
```

Edit, detail and delete work the same way. More: [schema-view options](https://fsiaonma.github.io/elpis/#frontend/schema-view.md) · [full project setup](https://fsiaonma.github.io/elpis/#guide/quick-start.md)

## Why Elpis

An admin system plus agents usually means two stacks and two deployments. Elpis makes them one.

| | Separate stacks | With Elpis |
|---|---|---|
| **Registration** | Wire up every module, page and agent | Drop a file in place. Found at startup |
| **Admin pages** | Hand-write tables and forms | Declare each field once |
| **Multiple clients** | Copy the project per client | Inherit a model, override the rest |
| **Business logic** | Agents call across services | Agents share the Nest process |
| **Visibility** | Piece runs together from logs | Typed, timed steps saved as a trace |
| **Swapping parts** | Rewrite the integration | Change config or supply a class |

### What's included

| Area | Capabilities |
|---|---|
| **Server** | Module scanning, validation, request signing, project isolation, jobs |
| **Front end** | Schema-driven pages, four menu types, model inheritance, i18n |
| **Agents** | Skills, tools, MCP, RAG, threads, multi-agent delegation, SSE streaming |
| **Quality** | Guardrails, argument validation, traces, eval assertions, sandbox tasks and adapters |

## Architecture

<img src="./docs/assets/architecture.en.svg" alt="Elpis architecture: your repository on top, the framework in the middle, infrastructure below" width="100%" />

### Technology

| Layer | Choice | Role |
|---|---|---|
| Server | NestJS 12 · Express 5 | Modules, guards, pipes, filters |
| Front end | Vue 3 · Element Plus · Pinia · Vite 8 | Schema-driven multi-page UI |
| Agent runtime | LangGraph · LangChain Core | Plan, execute, observe graph |
| Models | OpenAI-compatible API or `LlmProvider` | Chat and tool calling |
| Validation | class-validator · Ajv | DTOs, forms, tool arguments |
| Storage | Local files · MySQL (Knex) · Qdrant | Data, memory, traces, vectors |

### How an agent runs

<img src="./docs/assets/agent-loop.en.svg" alt="Agent loop: guardrail, plan, execute, observe, final" width="100%" />

1. **Guardrail** checks the input before any model call.
2. **Plan** sends the prompt, history and available tools to the model.
3. **Execute** runs the requested calls in parallel. A failed call returns to the model as a result.
4. **Observe** adds the results to the context and returns to plan.
5. **Final** ends the run when the model stops calling tools or reaches `maxIterations` (5 by default).

Delegation through `invoke_agent` uses the same loop, with cycle detection and a depth limit of 2.

### Design decisions

| Decision | Benefit | Cost |
|---|---|---|
| Convention over registration | A feature is one new file | Naming rules to follow |
| Load compiled `dist/` | No TypeScript loader in production | A compile step |
| Agents inside the Nest process | Direct access to services | Shared process resources |
| File storage by default | No database to start | Swap it before scaling out |
| Opt-in Harness features in the 3.0 project | Local analysis and verification in ordinary apps | Applications select source directories and review citations |

### What you can replace

| Part | How |
|---|---|
| Language and embedding models | `use` in `ai.llm` or `ai.embedding` with your own class |
| Conversation memory | `ai.store.memory.use` with a `MemoryStore` class |
| Vector store | `ai.store.vector`: local file or Qdrant |
| Tools | `ToolRegistryService.register()`, or an MCP server |
| Pages and form controls | Files at agreed paths. See [extension points](https://fsiaonma.github.io/elpis/#frontend/extension.md) |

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

- `_ENV` (`local`, `beta` or `production`) selects the file merged over `config.default.js`.
- Keep `node_modules`, `dist`, `logs`, `.elpis` and `config/config.local.js` out of Git.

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

`get` returns any Nest provider. Pass `signal` on to long-running work. See the [job guide](https://fsiaonma.github.io/elpis/#server/job.md).

## HTTP API

| Endpoint | Purpose |
|---|---|
| `POST /api/ai/agent/run` | Run an agent and return the result |
| `POST /api/ai/agent/run/stream` | Stream `step`, `delta` and `done` events |
| `GET /api/ai/trace/:runId` | Read an authorized summary within the caller’s scope |
| `GET /api/ai/agent/list` · `GET /api/ai/tool/list` | List permitted agent and tool names |
| `GET /api/project` · `GET /api/project/list` | Read project configuration |

`/api` paths need a request signature. Pages add it through `$curl`. See the [request pipeline](https://fsiaonma.github.io/elpis/#server/pipeline.md).

## Deploy to Production

```bash
_ENV=production node build.js              # build the front end
npx tsc && _ENV=production node server.js  # reads config/config.prod.js
```

- The server listens on `0.0.0.0:8080`. Set `PORT` and `IP` to change that.
- A failed front-end build exits with a non-zero code, so CI can stop there.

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

No. Skip the agent files and it is an admin framework. Skip `model/` and it is an agent server.
</details>

<details>
<summary><b>Which models can I use?</b></summary>

Any OpenAI-compatible service that supports tool calling, including local ones such as Ollama.
</details>

<details>
<summary><b>Does a schema page generate the backend too?</b></summary>

No. It generates the interface. You write the endpoints as an ordinary Nest controller.
</details>

<details>
<summary><b>Do I need the Harness projects?</b></summary>

No. Elpis 3.0 can generate, query and verify local impact records and compare reviewed runs in your application.
</details>

<details>
<summary><b>Does Elpis isolate code that agents run?</b></summary>

Only registered tasks explicitly invoked through `createSandbox` run in disposable Linux containers. The server chooses the program, limits and authorization policy. Execution requires local Docker and a reviewed local image. No other Elpis project is required. Failures never trigger host execution. Existing `runInSandbox` adapters remain supported.
</details>

## Inspect capabilities in Elpis 3.0

After building this checkout, start with `node dist/cli.js --help`. In an application with this build installed, use the local `elpis` binary. Run `elpis capability list`, then `elpis capability show <id>` and `elpis capability verify <id>` in the application root. Each command prints one JSON object.

Opt in with an `elpis.capabilities.json` array of public declarations. Each entry has an `id`, `purpose`, `contract` and `implementation`. Add project-relative paths in `rules`, `evidence` and `verify` for the policy, previous results and independent test. Verification checks local files only. Review the suggested `verify:<id>` npm script before running it separately. The CLI never starts the application or grants access to its data.

For change planning, try `elpis capability impact "adjust invoice totals"` or use an exact capability ID. The optional `elpis.impact.json` snapshot adds direct imports, reviewed rules, historical decisions and test locations. A matching snapshot covers only the files it cites. Use `queryCapabilityImpact` with a running application to check actual Agent and Skill registrations. For each Skill, pass an independent deployment label as the fourth argument to `queryCapability` or `queryCapabilityImpact`, e.g. `{ expectedRevision: 'inventory-v2' }`. A `matched` binding confirms the declared ID, implementation reference and revision. Check execution and authorization separately.

In the V3-14 local build, run `elpis capability impact invoice.read --strict` to rescan the selected capability. Compare `coverage.recorded` with `impact.state` and read `coverage.scan` for scope and gaps. A new importer can invalidate a previously matching record. Exit code 3 means the current locations cannot be confirmed. Dynamic targets need review. Even a successful check excludes aliases, indirect calls, runtime behavior and directories outside the declared scope. See the [maintenance guide](./docs/guide/ai-maintenance.md).

To generate a snapshot, add `"analysis": { "sources": ["src"] }` to each participating declaration. Select directories covering the implementation and its consumers. Optionally add entries such as `{ "category": "business_rule", "title": "Public fields", "quote": "unique text from the rules file" }` to `analysis.knowledge`. If the public title itself uniquely identifies the reviewed text in its source, omit `quote`. Run `elpis capability snapshot`, review the output and save it as `elpis.impact.json`. Use `elpis capability snapshot --check` to rescan for new importers. Both commands leave existing files untouched.

Opt in on a Skill with `capability: { definition, revision }` to record a public capability ID, implementation reference and deployment revision on execution steps. Use `observeCapabilityRun` on an authorized trace and `compareCapabilityRuns` to check two revisions against the same reviewed expectation. For [strict checks](./docs/guide/ai-maintenance.md), specify the target, caller scope and exact answer in `rule.business`. Supply independent access records as `executions`. Missing records yield `incomparable`. In this checkout, `npm run verify:project.query` reproduces a successful call and a correct answer that conceal an extra field in the returned data.

## Contributing

Issues and pull requests are welcome. For large changes, please open an [issue](https://github.com/fsiaonma/elpis/issues) first.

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

Design documents are in [`sdd/`](https://github.com/fsiaonma/elpis/tree/main/sdd) (Chinese). For `npm link` notes, see the [quick start guide](https://fsiaonma.github.io/elpis/#guide/quick-start.md).

## Security

- **The request signature is not authentication.** Its key is public. Add sign-in and permissions.
- **Guardrails are one layer.** Skills and tools must still check what the caller may do.

Found a vulnerability? Open an [issue](https://github.com/fsiaonma/elpis/issues) to ask for a private contact. Leave out the details.

## Community

- **Questions and bugs:** [GitHub Issues](https://github.com/fsiaonma/elpis/issues). Include versions and steps to reproduce.
- **Built something with Elpis?** Open a pull request to add it to this page.
- **Find it useful?** A star helps other people discover the project.

<a href="https://star-history.com/#fsiaonma/elpis&Date">
  <img src="https://api.star-history.com/svg?repos=fsiaonma/elpis&type=Date" alt="Star history of fsiaonma/elpis" width="600" />
</a>

## Acknowledgements

Thanks to the maintainers of [NestJS](https://nestjs.com/), [Vue](https://vuejs.org/), [Vite](https://vite.dev/), [Element Plus](https://element-plus.org/), [LangGraph](https://github.com/langchain-ai/langgraphjs) and the [Model Context Protocol](https://modelcontextprotocol.io/).

## License

Released under the [MIT License](./LICENSE). Commercial use is allowed. Keep the copyright and license notice.

Copyright © 2026 哲玄 (fsiaonma). Other Elpis projects carry their own licenses.
