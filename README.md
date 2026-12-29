<div align="center">

<img src="./docs/assets/favicon.svg" width="68" height="68" alt="Elpis" />

# Elpis

**A full-stack framework for AI coding assistants to build and maintain traditional systems and AI applications.**

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)](https://nodejs.org/)
[![MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

**English** · [简体中文](./README.zh-CN.md) · [Documentation](https://fsiaonma.github.io/elpis/) · [Upgrade from 2.2](./docs/guide/upgrade-3.0.md) · [Changelog](./CHANGELOG.md)

</div>

An assistant changes how your app reads inventory. **Which callers depend on that code? Can the caller access this warehouse? Did the agent actually read the stock it reported?**

Elpis connects each business operation to its rules, implementation and tests. A coding assistant can inspect those links before editing. At runtime your service and agent can share the same authorization and field selection. After a change, you can check the actual read and the answer separately.

## Try it without a model key

Use Node.js **22.12.0+** and npm in a new directory. The [inventory example](./examples/stock/README.md) uses synthetic data and a fixed model. It runs a service and a real agent loop locally without a database or Docker.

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

| Output | What the example verifies |
| --- | --- |
| `stock.read OK` | Unauthorized requests cause zero reads. An authorized read returns the SKU and quantity, keeping cost private. |
| `stock.read failed -> succeeded` | The first agent reports completion twice. The server denied the first request and allowed the second. |
| `stock.read answer-mismatch -> passed (fixed)` | Both versions could read A1. Only the fix reported the expected quantity of 7. |

The CLI checks file references. The two scripts exercise the behavior. [Follow the full investigation](./docs/guide/ai-maintenance.md) to trace callers, check runtime bindings and compare runs.

## Choose where to start

| Your goal | Start here |
| --- | --- |
| Build a web application | [Create an endpoint](https://fsiaonma.github.io/elpis/#guide/quick-start.md) with NestJS and TypeScript. Add [Vue pages](https://fsiaonma.github.io/elpis/#frontend/entry.md) with Vite. |
| Share one business rule | Import `loadCapabilityDefinition` and `bindCapability` from `@fsiaonma/elpis/core`. Supply the trusted identity, authorization and allowed fields in your application. |
| Run a service or job without agents | AI is on by default. Pass `aiRuntime: false` to `serverStart` or set `bootstrap.aiRuntime: false` in Job options to skip the built-in runtime. The installed dependencies stay the same. |
| Add an agent | Expose an authorized operation as a [Skill](https://fsiaonma.github.io/elpis/#ai/skill.md). The built-in LangGraph runtime handles tool calls and records each run. |

**One npm package** includes RepoMap for caller discovery, Context for reviewed rules, Observe for run inspection and Eval for regression checks. [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md) runs registered tasks on explicit request. The built-in executor requires local Docker and an approved image. It never falls back to host execution.

## Run an agent from a job

In a [TypeScript application](https://fsiaonma.github.io/elpis/#guide/quick-start.md), configure the [MockProvider](https://fsiaonma.github.io/elpis/#ai/llm.md) for an offline test. Keep the AI runtime enabled. This minimal agent has no tools.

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

## Upgrade and verify

- **Coming from 2.2.0?** Check [what changed](./CHANGELOG.md) and the [migration and rollback guide](./docs/guide/upgrade-3.0.md). Configure `ai.access` before exposing the built-in AI endpoints outside local mode. For an offline install, verify `fsiaonma-elpis-3.0.0.tgz` against the published integrity value.
- **Evaluating Elpis?** Read the [engineering benchmarks and limitations](./docs/guide/benchmark-3.0.md). The current experiments leave the effect of stronger models open.
- **Working on the framework?** Use Node.js 22.22.3+ on the 22.x line or 24.15.0+ on 24.x. Run `npm ci`, `npm run build` and `npm test`. See the [repository map](https://fsiaonma.github.io/elpis/#guide/structure.md) and [development records](https://github.com/fsiaonma/elpis/tree/main/sdd).
- **Maintaining an older installation?** See the [2.2 upgrade guide](./docs/guide/upgrade-2.2.md).
