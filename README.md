<div align="center">

# <img src="./docs/assets/favicon.svg" width="36" height="36" align="absmiddle" alt=""> Elpis

**A full-stack TypeScript framework for web and AI apps**

Build web apps and AI assistants that share a backend.<br>
Help your coding assistant find the code and tests behind each business rule.

**[Website](https://fsiaonma.github.io/elpis/en/home/)** · [Docs](https://fsiaonma.github.io/elpis/en/#index.md) · [Quick start](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) · [Apps](https://fsiaonma.github.io/elpis/en/applications/)

English · [简体中文](./README.zh-CN.md)

<a href="https://fsiaonma.github.io/elpis/en/applications/#elpis-wayplay"><img src="https://fsiaonma.github.io/elpis/site/previews/wayplay.webp" width="32%" alt="Wayplay"></a>
<a href="https://fsiaonma.github.io/elpis/en/applications/#elpis-fitroom"><img src="https://fsiaonma.github.io/elpis/site/previews/fitroom.webp" width="32%" alt="FitRoom"></a>
<a href="https://fsiaonma.github.io/elpis/en/applications/#elpis-playlab"><img src="https://fsiaonma.github.io/elpis/site/previews/playlab.webp" width="32%" alt="Playlab"></a>

[Explore 8 apps and their source →](https://fsiaonma.github.io/elpis/en/applications/)

</div>

## What Elpis does

### Build websites and admin dashboards

Write Vue pages and NestJS endpoints in one project. Elpis builds your pages with Vite and loads your compiled server modules. For admin screens, define the fields once to generate search filters, tables and edit forms.

[First page](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md) · [CRUD list](https://fsiaonma.github.io/elpis/en/#guide/crud.md) · [Admin UI (ZH)](https://fsiaonma.github.io/elpis/#frontend/schema-view.md)

### Connect AI to your services

Turn an inventory lookup into a tool so customers can ask “How many units of A1 are left?” The product page and the assistant share the same query and permission checks. The built-in LangGraph runtime calls the model, runs tools and records each step.

[Agent](https://fsiaonma.github.io/elpis/en/#guide/first-agent.md) · [Core](https://fsiaonma.github.io/elpis/en/#guide/core.md) · [RAG (ZH)](https://fsiaonma.github.io/elpis/#ai/rag.md) · [MCP (ZH)](https://fsiaonma.github.io/elpis/#ai/mcp.md)

### Work with a coding assistant

Would changing a price field break the cart or a sales report? Link the rule to its implementation and tests. Your coding assistant can then use the Elpis CLI to find callers in the directories you specify and identify the relevant tests. You can keep your existing stack.

[Adoption](https://fsiaonma.github.io/elpis/en/#guide/adopt.md) · [Assistant setup](https://fsiaonma.github.io/elpis/en/#guide/assistant.md) · [Try the lab](https://fsiaonma.github.io/elpis/en/harness-lab/)

## Quick start

Use Node.js **22.12.0+** and npm **9+**. Install Elpis in an empty directory.

```bash
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
```

**[Build a web page](https://fsiaonma.github.io/elpis/en/#guide/quick-start.md)** with a Vue form and a NestJS endpoint. Enter `Mina` to see **Hello, Mina** returned by the server.

**[Try an agent](./examples/stock/README.md)** with the included inventory example. See how the assistant can look up the right quantity and still give the wrong answer.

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

<details>
<summary>AI agent · Run without an API key</summary>

After installing Elpis above, run these commands in the same directory on macOS, Linux or WSL. This example uses synthetic data and a scripted local model. It needs no database or Docker.

```sh
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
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

The first assistant says “Done” whether the server denies the request or returns the stock level. The fixed version reports 7 units of A1. The [inventory service](./examples/stock/src/stock.js) decides who can read which fields. The [agent tool](./examples/stock/src/stock.skill.js) delegates the lookup to that service.

</details>

<details>
<summary>Maintenance · Find callers</summary>

Open the `stock/` copy from the example in your coding assistant and try this prompt.

> I’m adding an inventory report. Find the rule that keeps purchase costs private. Which callers can you confirm? What falls outside the scan? Show how to test that a denied request performs zero reads.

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

[Overview](https://fsiaonma.github.io/elpis/en/#index.md) · [What’s new (ZH)](https://fsiaonma.github.io/elpis/#guide/whats-new.md) · [Changes](./CHANGELOG.md) · [npm](https://www.npmjs.com/package/@fsiaonma/elpis)

<details>
<summary>Deployment and development</summary>

- Before exposing the [built-in AI endpoints](https://fsiaonma.github.io/elpis/#ai/api.md), configure `ai.access` to verify identity, authorize actions and filter responses. The built-in [Sandbox](https://fsiaonma.github.io/elpis/en/#ai/sandbox.md) requires local Docker and an approved image when you explicitly run a registered task. It never falls back to the host.
- Chinese references cover [deployment](https://fsiaonma.github.io/elpis/#guide/dev-deploy.md), [upgrade and rollback from 2.2](./docs/guide/upgrade-3.0.md), [upgrading to 2.2](./docs/guide/upgrade-2.2.md) and [benchmarks](./docs/guide/benchmark-3.0.md). For offline installation, verify the integrity of `fsiaonma-elpis-3.0.0.tgz` first.
- To work on the framework itself, use Node.js 22.22.3+ on the 22.x line or 24.15.0+ on 24.x. Run `npm ci`, `npm run build` and `npm test` from the repository root.

</details>

[Contributing](https://github.com/fsiaonma/elpis/blob/main/CONTRIBUTING.md) · [Report a vulnerability](https://github.com/fsiaonma/elpis/blob/main/SECURITY.md) · [MIT](./LICENSE)
