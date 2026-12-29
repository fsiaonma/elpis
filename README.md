<div align="center">

<img src="./docs/assets/favicon.svg" width="68" height="68" alt="Elpis" />

# Elpis 3.0

**A full-stack framework for AI coding assistants to build and maintain traditional systems and AI applications.**

[![npm](https://img.shields.io/npm/v/@fsiaonma/elpis?color=457bf8)](https://www.npmjs.com/package/@fsiaonma/elpis)
[![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)](https://nodejs.org/)
[![MIT](https://img.shields.io/badge/license-MIT-22a876)](./LICENSE)

**English** · [简体中文](./README.zh-CN.md) · [English guide](https://fsiaonma.github.io/elpis/en/) · [Website](https://fsiaonma.github.io/elpis/) · [What's new in 3.0](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [Upgrade from 2.2](./docs/guide/upgrade-3.0.md) · [Changelog](./CHANGELOG.md)

</div>

Give your coding assistant the rules and callers behind a change. Check what the application actually read and what the user heard. You can run a web app with the agent runtime disabled, or share authorization and field selection between an endpoint and an agent.

| Goal | First step |
| --- | --- |
| Try it without an API key | [Run the inventory example](./examples/stock/README.md) and catch a wrong answer after a successful lookup. |
| Maintain an existing system | [Describe one operation](https://fsiaonma.github.io/elpis/#guide/adopt.md) and give your [coding assistant](https://fsiaonma.github.io/elpis/#guide/assistant.md) a checklist. Keep your current framework. |
| Create an app | Build a [CRUD list](https://fsiaonma.github.io/elpis/#guide/crud.md) with `aiRuntime: false` or [run an offline agent](https://fsiaonma.github.io/elpis/#guide/first-agent.md) that calls a real Skill. |

## Try it without a model key

Start in an empty directory with Node.js **22.12.0+**, npm and a POSIX shell. The [inventory example](./examples/stock/README.md) uses synthetic data and a fixed model. The local agent loop runs without a database or Docker.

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

Look for these lines in the terminal.

```text
stock.read OK
stock.read binding matched
stock.read trace saved
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

| Output | What the example verifies |
| --- | --- |
| `stock.read OK` | Unauthorized requests cause zero reads. An authorized read returns the SKU and quantity, keeping cost private. |
| `stock.read failed -> succeeded` | The first agent reports completion twice. The server denied the first request and allowed the second. |
| `stock.read answer-mismatch -> passed (fixed)` | Both versions could read A1. Only the fix reported the expected quantity of 7. |

`failed -> succeeded` compares two permission levels. `answer-mismatch -> passed` compares two implementations with the same permission. Both run on Elpis 3.0.0. The CLI checks file references. The scripts exercise the behavior.

## What changed in 3.0?

Elpis 2.2 could already run agents, record traces and check tool calls. **3.0 gives coding assistants a way to investigate a change across the codebase and verify its business outcome.** The maintenance workflow ships in the same npm package.

| When | What you can do |
| --- | --- |
| Before editing | Find the decision behind a field restriction with [Context](https://fsiaonma.github.io/elpis/#guide/context.md). Rescan the declared source directories for new callers with [RepoMap](https://fsiaonma.github.io/elpis/#guide/repomap.md). |
| When executing | Share authorization and output fields through [Core](https://fsiaonma.github.io/elpis/#guide/core.md). For a task that requires isolation, register it with [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md). |
| After a change | Use [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) to identify the Skill and deployed revision that ran. Use [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) to check the actual object, access scope, returned fields and answer. |

## Let a coding assistant investigate the next change

Try this prompt in a coding assistant with access to the example directory.

> Before adding a stock report, find the rule that keeps cost private. Which callers can you verify? What falls outside the scan? Show how to test that a rejected request performs zero reads.

From `stock/`, generate a candidate snapshot. Review its references before using it as the baseline. Only create the first baseline in your fresh example copy.

```sh
../node_modules/.bin/elpis capability snapshot > candidate.json
cat candidate.json
```

```sh
cp candidate.json elpis.impact.json
../node_modules/.bin/elpis capability impact stock.read --strict
```

Expect `matched` and a direct import from `src/stock.skill.js`. The declared scope is `src/`, so check the root-level `check.js` separately. [Add a new caller](https://fsiaonma.github.io/elpis/#guide/repomap.md) to see the check return `stale` and exit with code 3. The [maintenance guide](./docs/guide/ai-maintenance.md) covers runtime bindings and independent regression checks.

## Choose where to start

| Your goal | Start here |
| --- | --- |
| Build a web application | [Create an endpoint](https://fsiaonma.github.io/elpis/#guide/quick-start.md) with NestJS and TypeScript. Add [Vue pages](https://fsiaonma.github.io/elpis/#frontend/entry.md) with Vite. |
| Share one business rule | Import `loadCapabilityDefinition` and `bindCapability` from `@fsiaonma/elpis/core`. Supply the trusted identity, authorization and allowed fields in your application. |
| Run a service or job without agents | AI is on by default. Pass `aiRuntime: false` to `serverStart` or set `bootstrap.aiRuntime: false` in Job options to skip the built-in runtime. The installed dependencies stay the same. |
| Add an agent | Expose an authorized operation as a [Skill](https://fsiaonma.github.io/elpis/#ai/skill.md). The built-in LangGraph runtime handles tool calls and records each run. |

The built-in Sandbox executor requires local Docker and an approved image. It runs registered tasks only on explicit request and never falls back to host execution.

<details>
<summary>Optional example · Run an agent from a job</summary>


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

</details>

## Upgrade and verify

- **Coming from 2.2.0?** Check [what changed](./CHANGELOG.md) and the [migration and rollback guide](./docs/guide/upgrade-3.0.md). Configure `ai.access` before exposing the built-in AI endpoints outside local mode. For an offline install, verify `fsiaonma-elpis-3.0.0.tgz` against the published integrity value.
- **Evaluating Elpis?** Read the [engineering benchmarks and limitations](./docs/guide/benchmark-3.0.md). The current experiments leave the effect of stronger models open.
- **Working on the framework?** Use Node.js 22.22.3+ on the 22.x line or 24.15.0+ on 24.x. Run `npm ci`, `npm run build` and `npm test`. See the [repository map](https://fsiaonma.github.io/elpis/#guide/structure.md) and [development records](https://github.com/fsiaonma/elpis/tree/main/sdd).
- **Maintaining an older installation?** See the [2.2 upgrade guide](./docs/guide/upgrade-2.2.md).

[Contributing](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [Report a security concern privately](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md)
