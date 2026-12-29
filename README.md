<div align="center">

<img src="./docs/assets/favicon.svg" width="68" height="68" alt="Elpis" />

# Elpis

**A full-stack TypeScript framework for developers and AI coding assistants**

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)](https://nodejs.org/)
[![MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

**English** · [简体中文](./README.zh-CN.md) · [Website](https://fsiaonma.github.io/elpis/en/home/) · [Quick start](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) · [Example apps](https://fsiaonma.github.io/elpis/en/applications/)

</div>

Elpis brings **Vue and Vite** for the UI, **NestJS** for APIs and background jobs, and **LangGraph** for AI agents into one project. You can start with a web app and let an agent call your existing services when you need a conversational interface.

Take an inventory app. A store clerk can look up a product in a table or ask “How many units of A1 are left?” Both paths can call the same function. You decide in one place which warehouses the clerk can access and which fields to return. The clerk sees the quantity. The purchase cost stays on the server.

During development, document the rule and point to its implementation and tests in your project’s capability manifest. Your [coding assistant](https://fsiaonma.github.io/elpis/en/#guide/assistant.md) can then use the Elpis CLI to find them and check which callers a change could affect. This works even if the table is the only interface you ship.

## Where to start

| Your goal | First step |
| --- | --- |
| Build a web app | [Create a page and an API](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md), then turn them into [a list you can edit](https://fsiaonma.github.io/elpis/en/#guide/crud.md). For a web-only app, set `aiRuntime: false` to disable the built-in agent runtime. |
| Add an AI assistant | Run the [inventory example](./examples/stock/README.md) below, then [build your first offline agent](https://fsiaonma.github.io/elpis/en/#guide/first-agent.md) and connect it to the lookup function. No model key required. |
| Maintain an existing system | [Start with one function](https://fsiaonma.github.io/elpis/en/#guide/adopt.md), document its rules and find the callers a change could affect. Keep your current web framework. |

Want to see a complete application first? Explore furniture layouts and walkway clearances in [FitRoom](https://fsiaonma.github.io/elpis-fitroom/) or follow an answer’s citations back to the source text in [Elpis RAG](https://fsiaonma.github.io/elpis-rag/).

## How an Elpis app fits together

For the inventory app, start with the page and API. Add the other directories as you need them. The detailed module references in this section are in Chinese.

| Directory | What you write | What Elpis provides |
| --- | --- | --- |
| `app/pages/` | A product list, search box and detail view | [Vue page entry points](https://fsiaonma.github.io/elpis/#frontend/entry.md), Vite builds and optional [field definitions](https://fsiaonma.github.io/elpis/#frontend/schema-view.md) shared across tables, filters and forms. |
| `app/modules/` | Inventory endpoints, permission checks and queries | Discovery of compiled NestJS modules, [controller helpers](https://fsiaonma.github.io/elpis/#server/controller.md) and [database access](https://fsiaonma.github.io/elpis/#server/service.md). |
| `app/skills/` | A function the agent can call (a Skill) that wraps the inventory lookup | [Skill registration](https://fsiaonma.github.io/elpis/#ai/skill.md) and dispatch with input arguments and request context. |
| `app/agents/` | Instructions and available tools for the store assistant | A [runtime](https://fsiaonma.github.io/elpis/#ai/overview.md) that calls models and tools, records each step and [streams answers](https://fsiaonma.github.io/elpis/#ai/api.md). |
| `app/jobs/` | A daily inventory report triggered by your scheduler | [One-off jobs](https://fsiaonma.github.io/elpis/#server/job.md) that reuse server dependencies without starting an HTTP server. |

You choose the model. Add [retrieval (RAG)](https://fsiaonma.github.io/elpis/#ai/rag.md) to search documents, [memory](https://fsiaonma.github.io/elpis/#ai/memory.md) for follow-up questions or [MCP](https://fsiaonma.github.io/elpis/#ai/mcp.md) to connect external tools.

## Build your first page

With Node.js **22.12.0+** and npm **9+**, follow the [quick start](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) for all the files and commands. A small greeting page shows how the browser and server work together without a database or model.

Here’s the server entry point from the tutorial, `server.js`.

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
  aiRuntime: false,
});
```

1. `homePage` sets the landing page. Elpis maps the filename `app/pages/project-list/entry.project-list.js` to `/view/project-list`.
2. The Vue page uses [`$curl`](https://fsiaonma.github.io/elpis/#frontend/curl.md) to send a signed `GET /api/hello?name=Mina` request. A NestJS controller returns the greeting.
3. After setting up the tutorial files, run `npm run build:dev` and `npm run dev` in separate terminals. Open `http://127.0.0.1:8080/`, enter `Mina` and click the greeting button. The page should display **Hello, Mina**.

## Try an inventory lookup without a model key

This standalone terminal example runs the inventory service, agent and Skill with synthetic data and a scripted local model. Start in a fresh directory on macOS, Linux or WSL.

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

The first query prints `{ sku: 'A1', available: 7 }`. Open the [inventory service](./examples/stock/src/stock.js) and the [Skill](./examples/stock/src/stock.skill.js) to see how they share authorization and field selection through [Core](https://fsiaonma.github.io/elpis/en/#guide/core.md). The command simulates a clerk’s identity. In your app, get permissions from a session verified by the server.

The CLI checks file references. `check.js` verifies that a denied request performs zero reads. `agent.js` checks what the assistant tells the clerk. Look for these lines in the output.

```text
stock.read OK
stock.read binding matched
stock.read trace saved
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

- `failed -> succeeded` compares two requests. The server denied the first lookup and allowed the second. The assistant said “Done” both times.
- `answer-mismatch -> passed` compares two versions of the assistant with the same permissions. The fixed version uses the lookup result to tell the clerk that 7 units of A1 are available.

<details>
<summary>Ask a coding assistant what a new inventory report would affect</summary>

Open your copy of `stock/` in a coding assistant and try this prompt.

> I want to add an inventory report. Find the rule that keeps purchase costs private. Which callers can you confirm? What falls outside the scan? Show how to test that a denied request performs zero reads.

Use [Context](https://fsiaonma.github.io/elpis/en/#guide/context.md) to inspect the rule and implementation, then generate a candidate snapshot for [RepoMap](https://fsiaonma.github.io/elpis/en/#guide/repomap.md).

```sh
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability snapshot > candidate.json
cat candidate.json
```

Review the references before saving the first baseline in this fresh copy and rescanning.

```sh
cp candidate.json elpis.impact.json
../node_modules/.bin/elpis capability impact stock.read --strict
```

Expect `matched` and a direct import from `src/stock.skill.js`. The scan covers `src/`, so check the root-level `check.js` separately.

To investigate an incorrect answer, use [Observe](https://fsiaonma.github.io/elpis/en/#guide/observe.md) to identify the Skill that ran and [Eval](https://fsiaonma.github.io/elpis/en/#guide/eval.md) to check the data and the answer. See the [maintenance guide](https://fsiaonma.github.io/elpis/en/#guide/ai-maintenance.md) or the [offline reference in Chinese](./docs/guide/ai-maintenance.md).

</details>

<details>
<summary>Run a minimal agent from a Job in a TypeScript app</summary>

Use the TypeScript settings from the quick start and configure [MockProvider](https://fsiaonma.github.io/elpis/#ai/llm.md) (Chinese reference). The agent runtime is enabled by default. This Job uses that default and the agent needs no tools.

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

From the application root, compile both files and run the job. Expect `[mock] hello`.

```sh
npx tsc -p .
node -e "require('@fsiaonma/elpis').jobStart('digest', { input: 'hello' }).then(r => console.log(r.output))"
```

</details>

## Deployment, upgrades and contributions

- Before exposing the [built-in AI endpoints](https://fsiaonma.github.io/elpis/#ai/api.md), configure `ai.access` to verify identity, authorize actions and filter responses. The built-in [Sandbox](https://fsiaonma.github.io/elpis/en/#ai/sandbox.md) requires local Docker and an approved image only when you explicitly run a registered task. It never falls back to host execution.
- Release references in Chinese include [what changed](https://fsiaonma.github.io/elpis/#guide/whats-new.md), the [changelog](./CHANGELOG.md), [upgrade and rollback from 2.2](./docs/guide/upgrade-3.0.md), [upgrading to 2.2](./docs/guide/upgrade-2.2.md) and [benchmarks](./docs/guide/benchmark-3.0.md). For offline installation, verify the integrity of `fsiaonma-elpis-3.0.0.tgz` first.
- To work on the framework itself, use Node.js 22.22.3+ on the 22.x line or 24.15.0+ on 24.x. Run `npm ci`, `npm run build` and `npm test` from the repository root.

[Contributing](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [Report a security issue privately](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md) · [MIT license](./LICENSE)
