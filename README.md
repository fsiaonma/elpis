<div align="center">

# <img src="./docs/assets/favicon.svg" width="36" height="36" align="absmiddle" alt=""> Elpis

**A full-stack AI framework built for coding agents**

Build Web apps in TypeScript and give AI assistants access to the same services and permission checks.<br>
When a requirement changes, follow the business rule to the code and tests with Codex.

**[Website](https://fsiaonma.github.io/elpis/en/home/)** · [Docs](https://fsiaonma.github.io/elpis/en/#index.md) · [Quick start](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) · [Apps](https://fsiaonma.github.io/elpis/en/applications/)

English · [简体中文](./README.zh-CN.md)

</div>

## What Elpis does

- [Build a dashboard](https://fsiaonma.github.io/elpis/en/#guide/crud.md) with Vue and NestJS. List, search and edit products without connecting a model.
- [Add an AI assistant](https://fsiaonma.github.io/elpis/en/#guide/first-agent.md). When a clerk asks “How many units of A1 are left?”, the same inventory service checks warehouse access and returns the quantity. Purchase costs stay on the server.
- [Work on an existing app](https://fsiaonma.github.io/elpis/en/#guide/adopt.md). Before adding an inventory report, find the pages and tools that use the lookup, then run the relevant tests to check that the report keeps costs private.

## Quick start

Use Node.js **22.12.0+** and npm **9+**. Install Elpis in an empty directory.

```bash
npm init -y
npm install --save-exact @fsiaonma/elpis
```

**Optional blank project.** You can start building in the current folder. To use a new subdirectory, preview the files first. Continue only if the list contains exactly `package.json`, `.gitignore`, `AGENTS.md` and `sdd/README.md`. If an older initializer lists sample files, skip it.

```bash
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent
```

Choose one command and append `--write`. Use a new directory. Open it, review the dependency and run `npm install`. Develop the app, rules and tests with Codex from your own requirements.

Once you have an implementation and `elpis.capabilities.json`, replace `<id>` in `./node_modules/.bin/elpis delivery <id> --plan` with your capability ID. `acceptance: not-run` means no tests have run. [Review the snapshot and run the checks](https://fsiaonma.github.io/elpis/en/#guide/codex-3.1.md).

## Build an employee directory with Codex

You can also open Codex in a separate empty directory and paste this request. Use the same Node.js and npm prerequisites and allow package installation. You can skip skill setup and model keys for this example.

```text
Use Elpis (@fsiaonma/elpis) to build an employee directory with create, read, update and delete operations, departments and access control.
Use synthetic data. Share a local URL and test accounts.

Add a request ID to transfers. Show timings and errors. Omit names and tokens.

Try a read-only delete and an unsigned admin delete. Verify neither changes data.

Run regression tests for creation, transfers, refresh and access. List gaps and rerun steps.
```

[Follow the four steps](https://fsiaonma.github.io/elpis/en/#guide/collaboration.md) · [Quick start](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md)

### Develop, debug and verify with Codex skills

[Install them in your project](https://fsiaonma.github.io/elpis/en/#guide/assistant.md), reopen Codex and send one request.

- **Start a project** — $elpis-dev Build an employee directory with transfers and a read-only role.
- **Investigate latency** — $elpis-observe A transfer was slow. Use redacted logs to locate the delay.
- **Check access** — $elpis-security Test a read-only account’s delete request. Did any records change?
- **Verify a fix** — $elpis-eval Transfers disappear on refresh. Reproduce the bug and retest the fix.

**What to verify** — Find the new employee after refreshing. Look up the transfer time by request ID. Check that the rejected delete made zero writes. Run the same test before and after the fix to see it fail, then pass.

**Start from a brief.** Ask Codex to implement transfer approvals from docs/transfers.md. The development skill first turns the brief into a spec, a plan and testable tasks (SDD). Small edits can go straight to verification.

**Continue in a new session.** Start with the generated `AGENTS.md` and `sdd/README.md`. Follow `elpis.capabilities.json` from a business rule to the implementation and its test in `check.js`.

[Local setup](./DEVELOPMENT.md) · [Development skill](./skills/elpis-dev/SKILL.md)

For in-app agents, use [Observe](https://fsiaonma.github.io/elpis/en/#guide/observe.md) to check an authorized run by runId and [Eval](https://fsiaonma.github.io/elpis/en/#guide/eval.md) to compare data and answers. The app still needs alerting, server-side access controls and business tests.

## Apps built with Elpis

<div align="center">

<a href="https://fsiaonma.github.io/elpis/en/applications/#elpis-wayplay"><img src="https://fsiaonma.github.io/elpis/site/previews/wayplay.webp" width="32%" alt="Wayplay"></a>
<a href="https://fsiaonma.github.io/elpis/en/applications/#elpis-fitroom"><img src="https://fsiaonma.github.io/elpis/site/previews/fitroom.webp" width="32%" alt="FitRoom"></a>
<a href="https://fsiaonma.github.io/elpis/en/applications/#elpis-playlab"><img src="https://fsiaonma.github.io/elpis/site/previews/playlab.webp" width="32%" alt="Playlab"></a>

[Explore 12 apps and their source →](https://fsiaonma.github.io/elpis/en/applications/)

</div>

## How a dashboard and an AI assistant share inventory rules

### Build websites and admin dashboards

Write Vue pages in `app/pages/` and NestJS endpoints and services in `app/modules/`. Elpis builds the frontend with Vite and loads your compiled server modules.

For a catalog dashboard, define the product name once and configure how it appears in the search box, table and edit form. You write the queries, save changes and enforce permissions. For custom interactions, you can write your own Vue components.

[First page](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) · [CRUD list](https://fsiaonma.github.io/elpis/en/#guide/crud.md) · [Admin UI (ZH)](https://fsiaonma.github.io/elpis/#frontend/schema-view.md)

### Connect AI to your services

Wrap the product page’s inventory lookup in a **Skill**, a tool your assistant can call. You choose the model and tools. The built-in LangGraph runtime coordinates the calls and records each step.

When a clerk asks “How many units of A1 are left?”, the model supplies the product ID. The server checks warehouse access and returns only the ID and quantity. The product page and chat share the same permission checks. Purchase costs stay on the server.

[Agent](https://fsiaonma.github.io/elpis/en/#guide/first-agent.md) · [Core](https://fsiaonma.github.io/elpis/en/#guide/core.md) · [RAG (ZH)](https://fsiaonma.github.io/elpis/#ai/rag.md) · [MCP (ZH)](https://fsiaonma.github.io/elpis/#ai/mcp.md)

### Work with a coding assistant

Keep your existing stack and start with one operation. The inventory example names the lookup `stock.read` in [elpis.capabilities.json](https://github.com/fsiaonma/elpis/blob/main/examples/stock/elpis.capabilities.json). Use that name to find these three files.

[Rules](https://github.com/fsiaonma/elpis/blob/main/examples/stock/README.md) · [Lookup function](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.js) · [Tests](https://github.com/fsiaonma/elpis/blob/main/examples/stock/check.js)

Before adding a report, try this prompt with your coding assistant.

> Find the callers of the inventory lookup. Can the new report show purchase costs? Cite the project rule, list the tests to rerun and flag any code outside the scan.

The assistant can use the Elpis CLI to locate the files and check callers in the directories you specify. After the change, run the tests to verify that a denied request reads nothing and an authorized request returns only the allowed fields.

[Adoption](https://fsiaonma.github.io/elpis/en/#guide/adopt.md) · [Assistant setup](https://fsiaonma.github.io/elpis/en/#guide/assistant.md) · [Business capabilities](https://fsiaonma.github.io/elpis/en/#guide/capability.md)

<details>
<summary>More examples · Résumé analysis, handoff and debugging</summary>

**Build an AI app** in a separate empty folder.

```text
Use Elpis (@fsiaonma/elpis) to build a résumé analyzer with uploads, text extraction, job matching and chat. Use synthetic résumés and a local mock model. Do not read API keys or call cloud services.
```

Try a frontend résumé and a backend résumé. Switch jobs and check the rankings and answers. A second user should have no access to the first user’s records.

**Continue in a fresh Codex session.** Open the résumé project with its source, lockfile and tests.

```text
Add candidate recommendations to this project. Rank résumés for a job using the existing scoring and access rules. Check that uploads, matching and chat still work.
```

**Investigate a report** in an app that already tracks interviews. Share only redacted records you’re allowed to inspect.

```text
The assistant reported the wrong interview stage. Reproduce it in a failing test. Check whose record it read, what the service returned and what the assistant said. Fix the cause and rerun the tests.
```

**Check a résumé answer.** Enable [execution summaries](https://fsiaonma.github.io/elpis/en/#guide/codex-3.1.md) and look up the runId to see which tool ran. Compare trusted access records with the answer. Keep résumé text out of Trace.

</details>

## Run more examples

**[Build a web page](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md)** with a Vue form and a NestJS endpoint. Enter `Mina` to see **Hello, Mina** returned by the server.

**Try an agent.** Expand the AI example below to see how an assistant can look up the right quantity and still give the wrong answer. No model key required.

**[Start with existing code](https://fsiaonma.github.io/elpis/en/#guide/adopt.md)** by documenting one function and finding the code that depends on it. You can do this without starting an Elpis server.

<details>
<summary>Web app · Connect a page to an API</summary>

Here’s the tutorial’s `server.js`. The AI runtime is on by default. For a web-only app, turn it off with `aiRuntime: false`.

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
  aiRuntime: false,
});
```

1. Create `entry.project-list.js` under `app/pages/`. The filename maps to `/view/project-list`.
2. Add a NestJS controller under `app/modules/` to handle `GET /api/hello`. The page sends a signed request with [`$curl`](https://fsiaonma.github.io/elpis/#frontend/curl.md) (Chinese reference).
3. Once the [tutorial files and scripts](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) are in place, run `npm run build:dev` and `npm run dev` in separate terminals. Open `http://127.0.0.1:8080/`.

</details>

[Watch the 45-second inventory walkthrough](https://fsiaonma.github.io/elpis/stock-demo.html)

<details>
<summary>AI agent · Run without an API key</summary>

Optional repository exercise. With the [Elpis source checkout](https://github.com/fsiaonma/elpis/tree/main/examples/stock) at `../elpis`, install the framework in a fresh practice directory and review the sample before running it. Skip this section for your own project.

```sh
cp -R ../elpis/examples/stock ./stock
cd stock
../node_modules/.bin/elpis capability verify stock.read
node check.js
node agent.js
```

The CLI checks file references. `check.js` verifies that a denied request performs zero reads. `agent.js` runs the agent and its lookup tool. Look for these lines.

```text
stock.read OK
stock.read binding matched
stock.read trace saved
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

The first assistant says “Done” whether the server denies the request or returns the stock level. The fixed version reports 7 units of A1. The [inventory service](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.js) decides who can read which fields. The [agent tool](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.skill.js) delegates the lookup to that service.

</details>

<details>
<summary>Maintenance · Find callers</summary>

From the `stock/` copy above, check your coding assistant’s findings about the new report. Use [Context](https://fsiaonma.github.io/elpis/en/#guide/context.md) to inspect the rule and implementation, then generate a candidate snapshot for [RepoMap](https://fsiaonma.github.io/elpis/en/#guide/repomap.md).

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

Use [Observe](https://fsiaonma.github.io/elpis/en/#guide/observe.md) to see which tool ran and [Eval](https://fsiaonma.github.io/elpis/en/#guide/eval.md) to check the data and answer against your expectations. See [troubleshooting](https://fsiaonma.github.io/elpis/en/#guide/ai-maintenance.md) or the [offline guide in Chinese](./docs/guide/ai-maintenance.md).

</details>

<details>
<summary>Jobs · Run an agent</summary>

Use the TypeScript settings from the web tutorial and configure [MockProvider](https://fsiaonma.github.io/elpis/#ai/llm.md) (Chinese reference). This Job uses the default AI runtime without starting a web server.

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

Compile and run from the application root. Expect `[mock] hello`.

```sh
npx tsc -p .
node -e "require('@fsiaonma/elpis').jobStart('digest', { input: 'hello' }).then(r => console.log(r.output))"
```

</details>

## Resources

[Overview](https://fsiaonma.github.io/elpis/en/#index.md) · [Development tools (ZH)](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [Changelog](./CHANGELOG.md) · [npm](https://www.npmjs.com/package/@fsiaonma/elpis)

<details>
<summary>Deployment and development</summary>

- Before exposing the [built-in AI endpoints](https://fsiaonma.github.io/elpis/#ai/api.md), configure `ai.access` to verify identity, authorize actions and filter responses. The built-in [Sandbox](https://fsiaonma.github.io/elpis/en/#ai/sandbox.md) requires local Docker and an approved image when you explicitly run a registered task. It never falls back to the host.
- Chinese references cover [deployment](https://fsiaonma.github.io/elpis/#guide/dev-deploy.md), [upgrades and rollback](./docs/guide/upgrade-3.0.md), [earlier migrations](./docs/guide/upgrade-2.2.md) and [benchmarks](./docs/guide/benchmark-3.0.md). For offline installation, check the archive integrity against the upgrade guide.
- To work on the framework itself, use Node.js 22.22.3+ on the 22.x line or 24.15.0+ on 24.x. Run `npm ci`, `npm run build` and `npm test` from the repository root.

</details>

[Contributing](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [Report a vulnerability](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md) · [MIT](./LICENSE)
