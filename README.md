# Elpis

**One framework for admin back offices and the AI agents that work in them.** NestJS on the server, Vite + Vue 3 + Element Plus in the browser, and a LangGraph agent runtime in the same process. Your repository holds modules, configuration and agents; Elpis does the starting, scanning, building and running.

English | [简体中文](./README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis.svg)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![license](https://img.shields.io/npm/l/@fsiaonma/elpis.svg)](./LICENSE)

**Documentation:** <https://fsiaonma.github.io/elpis/> (in Chinese). The home page has 12 diagrams of the architecture, the request pipeline, page rendering and the agent loop.

**2.2.0** adds precise tool assertions, optional argument validation and pluggable conversation storage. See the [changelog](./CHANGELOG.md) and [upgrade guide](./docs/guide/upgrade-2.2.md) in Chinese for local testing, compatibility checks and rollback.

## Why Elpis

Admin frameworks give you tables and forms. Agent frameworks give you a model loop. A product that needs both ends up joining two stacks, two configurations and two deployments. Elpis keeps them in one:

1. **Nothing to register.** Put a file in the agreed directory with the agreed name and it is loaded at startup: Nest modules, agents, skills, page entries, configuration.
2. **A page is a piece of configuration.** One `schemaConfig` produces a search bar, a paged table, create and edit forms, a detail panel and delete. A field is declared once and says which of those it appears in.
3. **Agents run next to your services.** A skill is a function in your repository, so it can call the same services your controllers call. Every run is recorded step by step.

## What is in it

| Layer | What you write | What Elpis does |
|---|---|---|
| Server | Nest modules in `app/modules/` | Scans and mounts them, validates input, checks the request signature, returns errors in one format, reads layered configuration |
| One-off jobs | `app/jobs/**/*.job.ts` | Runs a named task in a fresh Nest context with your services, agents and skills, then closes it without listening on a port |
| Front end | `model/` configuration, and pages in `app/pages/` when configuration is not enough | Builds with Vite (dev server with HMR, or a production build), renders menus and schema pages, and leaves five extension points for your own components |
| Agents | `app/agents/*.agent.ts`, `app/skills/*.skill.ts` | Runs the plan, execute, observe loop; tools, MCP servers, retrieval, threads, delegation to other agents, input guardrails, traces |

### Server

- Business modules are found in `dist/modules/**/*.module.js`; there is no list to maintain.
- A global validation pipe, exception filter, signature guard and project-key interceptor are already in place.
- Configuration is merged in order: the framework default, your `config.default.js`, then `config.{local|beta|prod}.js` chosen by `_ENV`.

### Run a job from CI or a terminal

A scheduler such as GitHub Actions can start a script in your project root. Define `app/jobs/digest.job.ts` and compile it to `dist/jobs/digest.job.js` with the rest of your modules.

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

Call it once from a CommonJS script after configuring the `assistant` agent and its model.

```js
const { jobStart } = require('@fsiaonma/elpis');

jobStart('digest', { input: 'Summarize the release notes below…', timeoutMs: 60000 })
  .then(result => console.log(result.output))
  .catch(error => { console.error(error); process.exitCode = 1; });
```

The promise resolves to the value returned by `run` after cleanup. A thrown error, timeout or cancellation rejects it. Pass an external `AbortSignal` via `signal` to cancel a run. The timeout covers the handler only. Forward the signal to any long-running work, since cancellation is cooperative. See the [Job guide](https://fsiaonma.github.io/elpis/#server/job.md) for the full contract.

### Front end

- A **model** describes a kind of system (its menus, pages and fields); a **project** inherits a model and overrides or adds to it. One code base serves many projects.
- A menu item is one of four kinds: `schema` (a page from configuration), `iframe`, `custom` (your own Vue page) or `sider` (a second-level menu).
- The dashboard ships with Chinese and English interface text; choose with `locale` in `serverStart`.

### Agents

- **Skills and tools:** your own functions, tools registered from a Nest service, and tools from MCP servers over stdio or HTTP.
- **Retrieval:** chunking, embedding and a vector store (a local file store, or Qdrant).
- **Multi-turn and multi-agent:** threads by `threadId`; one agent can delegate to another with `invoke_agent`, with a depth limit and cycle detection.
- **Seeing what happened:** seven step types (`plan`, `skill`, `tool`, `observe`, `final`, `guardrail`, `delegation`), streamed over SSE as they occur and saved as a trace you can fetch by run id. Assertion helpers are exported for regression evals.
- **Feedback** links corrections to traces by `runId`. Supply a redaction function to create deduplicated candidates, then export regression cases using human review records from your platform.
- **External execution** lets a skill delegate document parsing through `runInSandbox`. Elpis bounds the wait and requests cleanup. Your adapter and external service handle isolation and enforce resource limits.
- **Models:** any OpenAI-compatible service through configuration, or your own provider class.

## Quick start

Use Node.js 20.x from 20.19.0 or Node.js 22.12.0 and later, with npm 9 or later.

```bash
mkdir my-app && cd my-app
npm init -y
npm install @fsiaonma/elpis
npm install -D typescript@6 @types/node@22 @types/express@5 nodemon concurrently
```

The server entry, `server.js`:

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({ name: 'MyApp', homePage: '/view/project-list' });
```

An endpoint, `app/modules/hello/hello.controller.ts` (with a `hello.module.ts` beside it that lists the controller):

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

An agent, `app/agents/assistant.agent.ts`:

```ts
import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'assistant',
  skills: [],   // names of skills in app/skills/*.skill.ts
  tools: [],    // names of built-in, registered or MCP tools
  prompt: 'You are a helpful assistant. Answer briefly.',
};

export default agent;
```

Elpis loads compiled files from `dist/`, so the project also needs a `tsconfig.json`, a `build.js` for the front end and a few npm scripts. The [quick start guide](https://fsiaonma.github.io/elpis/#guide/quick-start.md) has all of them to copy. Then, in two terminals:

```bash
npm run build:dev   # front end: Vite dev server on 127.0.0.1:9002
npm run dev         # server: compiles TypeScript and listens on 8080
```

Open <http://localhost:8080/view/project-list>.

To call a model, add an entry under `ai.llm` in `config/config.local.js` (`baseURL`, `model`, `apiKey`), then:

```bash
POST /api/ai/agent/run          { "agent": "assistant", "input": "..." }
POST /api/ai/agent/run/stream   # the same, as server-sent events: step, delta, done
```

Paths containing `/api` require a request signature. Pages send it for you through `$curl`; to call an endpoint by hand, add its path to `apiSignVerify.whiteList`.

## A page from configuration

```js
// model/shop/model.js (excerpt)
schemaConfig: {
  api: '/api/proj/product',
  schema: {
    type: 'object',
    properties: {
      product_name: {
        type: 'string',
        label: 'Product name',
        maxLength: 10,
        tableOption: { width: 200 },               // a column in the table
        searchOption: { comType: 'input' },        // a field in the search bar
        createFormOption: { comType: 'input' },    // a field in the create form
        editFormOption: { comType: 'input' },      // a field in the edit form
        detailPanelOption: {},                     // a row in the detail panel
      },
    },
    required: ['product_name'],
  },
}
```

The page calls `GET {api}/list` for the table and `GET`, `POST`, `PUT`, `DELETE {api}` for one record; you write those endpoints as an ordinary Nest controller. The full reference is in the docs: [model and project](https://fsiaonma.github.io/elpis/#frontend/model.md), [menus](https://fsiaonma.github.io/elpis/#frontend/menu.md), [schema-view](https://fsiaonma.github.io/elpis/#frontend/schema-view.md).

## Built with Elpis

- [elpis-demo](https://github.com/fsiaonma/elpis-demo): a sample business repository with admin pages, agents, skills, retrieval, evals and MCP servers. It needs MySQL.
- [elpis-repomap](https://github.com/fsiaonma/elpis-repomap): turns a repository into an onboarding report in which every conclusion cites lines of code.

## Limits

- **The documentation site is in Chinese only.**
- **Sign-in is yours to write.** Elpis checks the request signature; user sessions and permissions belong to your modules. The docs have a guard you can start from.
- **Schema pages need endpoints.** The configuration produces the page, not the server side; the endpoints behind `api` are written by hand to a fixed convention.
- **Two processes in development:** the Vite dev server and the Nest server.
- **File storage is the default** for memory, traces and vectors under `.elpis/`. Set `ai.store.memory.use` to a custom `MemoryStore` class for both servers and jobs. Vectors also support Qdrant.
- **Guardrails** check input by keyword and pattern. Set `ai.guardrail.validateArguments` to `true` to validate Skill and Tool arguments against their input schemas before execution. Applications still enforce permissions.

## Development

```bash
git clone https://github.com/fsiaonma/elpis.git
cd elpis && npm install
npm run build        # compile the server to dist/
npm run build:watch  # the same, on change
npm test             # mocha
npm run lint
npm run docs:build   # bundle docs/**/*.md for the documentation site
```

To try your changes in a business repository, run `npm link` here and `npm link @fsiaonma/elpis` there. Both must then use one copy of `@nestjs/*`, `class-validator` and `class-transformer`; the [quick start guide](https://fsiaonma.github.io/elpis/#guide/quick-start.md) shows the `paths` setting for that.

The design documents for each stage (Vite, Nest, agents and Harness) are in [`sdd/`](https://github.com/fsiaonma/elpis/tree/main/sdd) (in Chinese).

## Harness integration example

Did the service slow down, or did the checker break? The [reference app](./examples/harness-integration/README.md) runs the same six measurements twice. Fixing the CSV format turns a failed check into a valid result: **one measurement still exceeds 200 ms**.

RepoMap and Context verify the dependency and budget rule before a controlled Sandbox run. Observe records both attempts. After you review and approve both previews, Eval compares them against the same assertions. The five products remain independently usable.

[Interactive demo](https://fsiaonma.github.io/elpis/harness/index.html#/en) (synthetic data, no local execution) · [Local setup](./examples/harness-integration/README.md#prepare) · [Integration guide in Chinese](https://fsiaonma.github.io/elpis/#guide/harness-integration.md)

## License

[MIT](./LICENSE)
