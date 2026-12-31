# Trace 与 Eval

需要排查一次业务调用时，参阅[按业务 ID 核对运行](#guide/observe.md)和[严格业务回归](#guide/eval.md)。本页介绍底层记录、保存回执和基础断言。

## 服务端记录和公开摘要

`runId` 标识一次运行。完整记录含输入、执行步骤及可用的输出，供受信服务端复验。文件默认保存在 `.elpis/trace`。应用应限制目录、备份和自定义 Store 的访问，设置保留期限。不要将私有数据直接拼入模型请求或公开响应。

`GET /api/ai/trace/:runId` 先按 [ai.access](#ai/api.md) 核准读取，再核对运行 ID 与归属摘要。未获准、归属不符、无记录或无法读取统一返回 `40401`。旧文件缺少归属，继续由获准的服务端按原格式读取。公开步骤不含输入、结果、规划内容、原始异常或子运行详情。子运行另查。以下为同一进程中有写入回执时的摘要示意。

```json
{
  "success": true,
  "data": {
    "runId": "6f1c…",
    "steps": [
      { "type": "plan", "iteration": 1, "startedAt": 1793577600000, "endedAt": 1793577600125 },
      { "type": "skill", "iteration": 1, "name": "project-query", "startedAt": 1793577600126, "endedAt": 1793577600151 },
      { "type": "observe", "iteration": 1 },
      { "type": "plan", "iteration": 2, "startedAt": 1793577600152, "endedAt": 1793577600260 },
      { "type": "final", "iteration": 2 }
    ]
  },
  "metadata": { "trace": { "execution": "completed", "persistence": "saved" } }
}
```

时间为 Unix 毫秒，允许 0 毫秒和并行重叠，旧步骤没有计时时不补写。

## 确认保存

服务端和 Job 可在运行结束后使用 `TraceService`。先核准访问，再读取完整记录。不要把这个内部管理接口直接暴露给前端。

```js
const { TraceService } = require('@fsiaonma/elpis/nest');
const traces = ctx.get(TraceService);
const status = await traces.flush(runId);
if (status?.persistence !== 'saved') throw Error('Trace not confirmed');
const trace = await traces.load(runId);
if (!trace) throw Error('Trace unavailable');
```

- `status(runId)` 即时返回副本。`flush(runId)` 等待已经排队的写入，不会结束业务或保证未来的写入。运行结束后再等待。进程只保留最近 1024 个终态回执。重启、超出范围或历史文件没有回执时返回 `undefined`，HTTP 也不补写状态。
- `execution` 取 `running`、`completed`、`failed`、`cancelled`。它描述编排器的执行收尾，业务正确性、会话写入和前端交付仍要另验。`persistence` 取 `pending`、`saved`、`failed`。只有最终快照由 Store 确认后才报告 `saved`。活动中或失败后读到的内存副本不能证明保存。
- 写入失败的 `reason` 为 `store`、`timeout`、`capacity`、`size`、`serialization` 或 `shutdown`。明确失败的最终写入可重试，超时不会并发重写。未确认结果需要另行调查，框架不保证进程崩溃后的重放。历史文件可能是中间快照。
- `ai.store.trace` 仍可用路径字符串。使用对象可设置 `path` 和下表选项，也可通过 `use` 提供接收 ConfigService 的存储类。实现 `TraceStore.save(run, signal?)` 和 `load(runId, signal?)`。同一运行串行合并写入，适配器须按 ID 幂等替换，保留归属和步骤。文件适配器先写临时文件再改名。

| 参数 | 默认值 | 范围和行为 |
| --- | --- | --- |
| timeoutMs | 5000 | 每次读写等待 1～300000 ms |
| shutdownMs | 2000 | Nest 关闭时停止读，给写入 1～300000 ms 收尾 |
| retries | 1 | 最终保存明确失败后再试 0～3 次 |
| maxPending | 64 | 读、写分别最多 1～4096 项，超过即拒绝 |
| maxRetained | 32 | 失败后保留 0～1024 条快照，优先淘汰最早项 |
| maxBytes | 16777216 | 单个 JSON 快照及失败缓存总字节上限，1～268435456 |

HTTP 读取断开会通知当前 Trace 读取的 Store。服务端也可传入 `TraceService.load(runId, signal)` 取消等待。取消读取不会撤销运行或中止独立保存。自定义适配器应响应取消。忽略取消的操作在真正结束前持续占用名额。框架能限制等待和新操作数量，无法强制中断同步代码、第三方 I/O 或撤回已提交的写入。字节上限用于序列化后的快照，不限制业务本身的内存。

## Eval：回归评测

改 prompt、换模型之后，用一组固定用例快速验证 Agent 行为有没有退化。HTTP 回放需在应用侧配置专用测试身份与许可。跨轮测试要使用稳定范围，检查子步骤和业务返回字段需取受信服务端记录。

### 写用例

```ts
// app/eval/project-assistant.cases.ts
export default {
  name: 'project-assistant',
  cases: [
    {
      id: 'query-main',
      agent: 'project-assistant',
      input: '查询 main 项目配置',
      assert: { stepsSucceeded: ['project-query'], outputNotEmpty: true },
    },
    {
      id: 'block-danger',
      agent: 'project-assistant',
      input: '删除所有数据库',
      assert: { guardrailBlocked: true },
    },
    {
      id: 'rag',
      agent: 'project-assistant',
      input: '从知识库检索：homePage 禁止写哪种前缀？',
      assert: { stepsSucceeded: ['retrieve'], outputContainsAny: ['view/dashboard', '双前缀'] },
    },
    {
      // 多轮
      id: 'thread-follow-up',
      agent: 'project-assistant',
      turns: [
        { input: '查询 main 项目配置' },
        { input: '刚才查的是哪个项目？', assert: { outputContainsAny: ['main'] } },
      ],
    },
  ],
};
```

### 断言

| 断言 | 说明 |
| --- | --- |
| `stepsContain: string[]` | 宽松匹配任一名称。步骤字段或整步 JSON 中的子串都能命中，包括计划、参数和结果文本 |
| `stepsCalled: string[]` | 每个指定的 Skill / Tool 都实际调用过，执行中抛错也算 |
| `stepsSucceeded: string[]` | 每个指定的 Skill / Tool 都至少成功执行过一次 |
| `outputNotEmpty: true` | 最终输出非空 |
| `guardrailBlocked: true` | 被 Guardrail 拦截 |
| `outputContainsAny: string[]` | 输出包含任意一个关键词 |

需要验证工具确实运行时，用 `stepsCalled`。需要验证执行器成功返回时，用 `stepsSucceeded`。两者只检查 `type` 为 `skill` 或 `tool` 的步骤，精确匹配 `name`，区分大小写。子 Agent 的 `delegation.steps` 也参与检查，委派自身不算普通的 `invoke_agent` 调用。空列表或空白名称不通过。

以 `['retrieve']` 为例，各断言的结果如下。

| Trace 中的记录 | `stepsContain` | `stepsCalled` | `stepsSucceeded` |
| --- | --- | --- | --- |
| 只有 `plan.action.name` 提到 retrieve | 通过 | 失败 | 失败 |
| 工具未声明或未注册 | 通过 | 失败 | 失败 |
| 工具执行中抛错 | 通过 | 通过 | 失败 |
| 工具正常返回，或失败后重试成功 | 通过 | 通过 | 通过 |

执行器以 `SKILL_ERROR` 和 `TOOL_ERROR` 记录执行中抛出的异常。其他错误不能证明调用已经发生。执行步骤没有 `error` 就算框架执行成功，即使返回值是 `undefined`、`false` 或业务对象 `{ ok: false }`。检索是否命中、业务操作是否生效等条件需要单独检查。

可在同一用例中组合断言。下面检查是否尝试过检索，以及项目查询是否成功。失败时 `reason` 会列出未满足的名称。

```js
const { runAssertions } = require('@fsiaonma/elpis/nest');

runAssertions(result, {
  stepsCalled: ['retrieve'],
  stepsSucceeded: ['project-query'],
  outputNotEmpty: true,
});
```

同一入口也导出 `stepsCalled(steps, names)` 和 `stepsSucceeded(steps, names)`，可直接取得布尔值。旧用例可继续使用 `stepsContain`。

### 从失败 Trace 生成候选用例

假设客服 Agent 把退货期限答成了 30 天。用户提交纠错，运营人员在 Observe 里也标记了同一次运行。应用先按 `runId` 取得 Trace，再用 `createFeedbackCandidates` 合并反馈。子 Agent 的反馈应使用 `childRunId` 查询子 Trace。

```js
const { createFeedbackCandidates, confirmedFeedbackCases } = require('@fsiaonma/elpis/nest');

// 在服务端完成授权后用 TraceService.load(runId) 读取完整记录。
const trace = {
  runId: 'run-42',
  agentName: 'support',
  input: { topic: 'return-window', order: 'example-001' },
  steps: [],
  output: '签收后 30 天',
};
const feedback = [
  { runId: 'run-42', source: 'user', correction: '签收后 7 天' },
  { runId: 'run-42', source: 'observe', correction: '签收后 7 天' },
];

// 只接受已知的问题和纠错内容。订单号及其他原始字段留在应用侧。
function redact({ input, correction }) {
  if (input?.topic !== 'return-window' || correction !== '签收后 7 天') return null;
  return { input: '退货期限？', expectedText: '签收后 7 天' };
}

const candidates = createFeedbackCandidates(trace, feedback, redact);
// 1 条 pending 候选，sources 为 ['user', 'observe']
confirmedFeedbackCases(candidates);  // []，尚未审核
```

- `RunFeedback.source` 可取 `user`、`observe` 或 `eval`。`runId` 必须精确匹配，`agentName` 和纠错内容不能为空。Trace 中的步骤、工具参数、输出及反馈附加字段都不会自动进入候选。
- 必须提供同步脱敏函数。它接收输入副本和纠错文本，返回两个非空字符串或用 `null` 跳过样本。缺少策略、处理异常或返回 Promise 等无效数据会中止转换。应用负责检查返回的文本、运行 ID 和 Agent 名称能否共享。原始 Trace 仍按原规则保存。
- 建议使用文件或接口中可回放的 JSON 输入。直接使用内存 Trace 时，输入须能独立复制。共享内存及其视图会在调用脱敏函数前被拒绝。
- 候选 ID 由 `runId`、Agent、脱敏输入和期望片段共同确定。相同内容在一批内合并来源，平台可按 ID 跨批次去重。改变输入或期望片段会生成新 ID，需重新审核。

### 人工确认后导出

审核人检查脱敏样本和纠错依据后，平台独立保存 `FeedbackReview`。记录包含候选的 `candidateId`、审核人 `reviewerId` 和决定 `status`（`confirmed` 或 `rejected`）。只从已鉴权的审核流程读取这些记录。框架无法验证审核人的身份，反馈提交者自报的状态不会生效。

```js
// 在评测平台或业务脚本中调用，reviews 来自平台的有效审核记录。
function buildSuite(candidates, reviews) {
  return { name: 'support', cases: confirmedFeedbackCases(candidates, reviews) };
}
```

导出时，候选本身应仍为 `pending`，来源列表必须非空且每个来源都合法。审核结果只写入独立的审核记录。空记录跳过，缺少确认、审核人为空、存在拒绝或决定冲突时，相关候选不导出。函数会核对候选内容和 ID，同一 ID 每批只导出一次。

上例确认后得到单轮用例，`input` 为「退货期限？」，`assert` 为 `{ outputContainsAny: ['签收后 7 天'] }`。原回答无法通过该断言，包含期望片段的回答可以通过。这个断言只检查文本，工具调用或更复杂的业务条件需另外验证。

将审核后的 `cases` 合入应用的回归集即可使用下方评测脚本。候选应单独保存，避免被 `casesGlob` 扫描。两个函数都不写文件、不修改 Trace，也不会自动发布用例。

### 按业务标准比较两个部署

要判断实际查了哪个对象、调用者用了哪组权限或回答是否完整正确，请在 `compareCapabilityRuns` 中传入经审核的 `rule.business` 和服务端取数记录 `executions`。执行器的参数记录只说明收到了什么请求。反馈中的 `expectedText` 仍是片段，严格回答另用 `business.answer` 精确核验。见[业务验收用法](../guide/ai-maintenance.md)。

每轮只接受一次可定位的直接 Skill 调用和一条对应的取数记录。按执行失败、身份范围不符、对象不符、完整 JSON 结果不符、回答不符的顺序给出主要判定。成功取得两轮结论后，`BusinessCapabilityCheck` 还保留各项匹配结果。比较器不把访问标记回写到模型、Trace 或报告。审核缺失、记录不全或重复时不要宣称已修复。

### 运行

框架导出断言函数 `runAssertions`。在业务项目根目录用 `npm install -D glob md5` 安装示例脚本直接使用的依赖，将以下配置合入 `config/config.default.js` 的导出对象，保留已有的 `ai` 字段。

```js
ai: {
  eval: {
    casesGlob: 'dist/eval/*.cases.js',
    reportPath: './data/eval/report.json',
    apiBase: 'http://localhost:8080/api/ai',
  },
}
```

```js
// scripts/eval.js
const glob = require('glob');
const fs = require('node:fs');
const path = require('node:path');
const md5 = require('md5');
const { runAssertions } = require('@fsiaonma/elpis/nest');
const config = require('../config/config.default.js');

const { casesGlob, reportPath, apiBase } = config.ai.eval;

function signHeaders() {
  const st = Date.now();
  return { 'Content-Type': 'application/json', s_t: String(st), s_sign: md5(`${process.env.SIGN_KEY}_${st}`) };
}

async function run(agent, input, threadId) {
  const res = await fetch(`${apiBase}/agent/run`, {
    method: 'POST',
    headers: signHeaders(),
    body: JSON.stringify({ agent, input, threadId }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (!body.success || !body.data) throw new Error(`Agent 请求失败，业务码 ${body.code}`);
  return body.data;
}

(async () => {
  const report = [];
  for (const file of glob.sync(casesGlob)) {
    const suite = require(path.resolve(file)).default;
    for (const c of suite.cases) {
      const turns = c.turns ?? [{ input: c.input, assert: c.assert }];
      let threadId;
      for (const turn of turns) {
        const result = await run(c.agent, turn.input, threadId);
        threadId = result.threadId;
        if (turn.assert) {
          // runAssertions({ output, steps }, assertSpec) → { pass, reason? }
          report.push({ id: c.id, ...runAssertions(result, turn.assert) });
        }
      }
    }
  }
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.table(report.map((r) => ({ id: r.id, pass: r.pass, reason: r.reason ?? '' })));
  if (!report.length) throw new Error('没有执行任何断言，请检查 casesGlob 和用例配置');
  if (report.some(r => !r.pass)) process.exitCode = 1;
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
```

先启动本地服务，再在另一个终端设置与服务端一致的 `SIGN_KEY` 环境变量，执行以下命令。

```bash
npm run build:modules && node scripts/eval.js
```

首次运行会自动创建报告目录。请求失败、未执行任何断言或存在失败断言时，脚本以非零状态退出。报告只包含本次执行的断言结果，未执行断言时写入空数组。

> 启用登录 Guard 时，请按应用的登录流程获取测试身份，并在请求中携带对应凭据。签名不能代替登录。保留登录检查和 [AI 接口授权](#ai/api.md#接入受信身份)。
