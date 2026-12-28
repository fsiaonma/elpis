# 让 AI 接手一项业务

编程助手负责查明规则、修改程序和复验。运行在应用内的 Agent 负责为已授权用户执行操作。两者都不能从声明或模型回答推断权限。

## 从库存例子开始

按迁移指南把库存示例复制到空应用的 `stock` 目录。从这里运行已安装的命令。实际项目则以声明所在应用根目录为工作目录，使用它自己的本地 CLI。

```sh
CLI=../node_modules/.bin/elpis
"$CLI" --help
"$CLI" capability list
"$CLI" capability show stock.read
"$CLI" capability verify stock.read
```

只读取受信目录中可公开的声明。查看 `src/stock.js`、`src/stock.skill.js`、规则和独立用例。离线查询的 `registration: unknown` 表示还没有检查当前运行时。即便引用齐全，`acceptance: not-run` 仍表示尚未执行业务验收。若返回 npm 命令，先核对脚本、权限与数据范围。

## 变更前查影响

```sh
"$CLI" capability snapshot > candidate.json
cat candidate.json
```

人工复核引用、范围和来源，确认没有敏感数据后，在空白示例中保存。已有项目先与原文件比较并保留旧版本。

```sh
cp candidate.json elpis.impact.json
"$CLI" capability snapshot --check
"$CLI" capability impact stock.read
```

示例的 `analysis.sources` 只含 `src`。可看到 Skill 的直接导入和两条依据。范围外的普通调用、动态依赖和现网部署仍需核对。添加调用方后必须重扫。旧快照变为 `stale` 时不要直接批准。检查声明或来源后重新生成、审核并复验。只有 `matched` 可用于本次已覆盖文件的定位。

## 按 SDD 交付

| 阶段 | 需要留下的内容 |
| --- | --- |
| spec | 写清对谁开放、输入、结果、禁止公开的字段和独立判据。例中拒绝访问时读取数为零 |
| plan | 追踪两个入口和实际注册，确定最小改动、未知项和回退方式。检查是否有未经过同一授权的旧路径 |
| tasks | 一次选择一项。冻结成功、拒绝、缺失和错误结果的用例及命令，保留基线 |
| implement | 先复现失败，再改实现。重新构建后按原条款验收。保存变更、运行环境、失败重试和未验项 |

在样例中单独运行 `node check.js` 和 `node agent.js`。一个检查普通服务，一个在临时 Job 实际装配并读取落盘 Trace。两者共用 `bindCapability` 的解析、授权、执行与投影。输入中的身份字段没有授权效力。本例保留读取次数，真实项目须由服务端提供可信身份并关联独立审计。

## 核对当前应用实际装配

在已初始化的 Nest 应用或 Job 中，用部署清单提供的预期版本检查 Skill。传入本次部署的完整声明集合，才能查出跨能力重名。不要从待查 Skill 取版本当作预期。

```js
const { queryCapability } = require('@fsiaonma/elpis/nest');
const view = queryCapability('stock.read', definitions, ctx, { expectedRevision: 'inventory-v2' });
for (const { skill, agents, registration, verification } of view.bindings) {
  console.log(skill, agents, registration, verification);
}
```

前三个参数的旧调用保持原输出。`registration: registered` 只确认按名称找到 Skill。`agents` 为 `null` 表示未核实，空数组表示本次没有 Agent 声明使用它。加第四个参数后逐项看 `verification.state`。同样的选项可传给 `queryCapabilityImpact`，结果位于 `view.bindings`，与影响快照及离线文件检查分开。

| 状态 | 如何处理 |
| --- | --- |
| `unknown` | 无上下文、扫描未就绪或无法可靠读取。检查应用实例与初始化时机 |
| `missing` | 已查注册表但缺少 Skill。检查部署目录与扫描告警 |
| `unmarked` | 旧 Skill 未提供 `capability`。不能推断历史归属 |
| `invalid` | 检查可执行入口、Skill 名称归属、标记格式和预期版本。版本须以字母、数字或下划线开头，后续还允许点和连字符，最长 128 个字符 |
| `mismatch` | `fields` 指出不符的 `id`、`implementation` 或 `revision`。逐项核对发布清单 |
| `conflict` | 查看 `conflicts` 中的类别、名称与两处来源。检查重复文件、同一 Agent 的同名 Skill 与 Tool、多个声明占用同一 Skill。重复能力 ID 仍抛出 `DUPLICATE_CAPABILITY_ID`，`positions` 给出从零开始的声明下标 |
| `matched` | 当前注册的 Skill 声明了该名称，能力 ID、实现引用、版本一致。还需检查目标 Agent 是否引用它，以及实际分派、权限与业务结果 |

例如预期部署为 `inventory-v2`，应用仍加载 `inventory-v1`，名称会显示已注册，严格核验会返回 `mismatch` 和 `['revision']`。查询不调用模型或业务，也无法证明部署标签与实现内容的真实性。原来的授权、执行和验收缺口仍保留。

## 确认运行记录

完整步骤由受信服务端读取，浏览器只接收摘要。先独立核实身份和运行归属。在 Job 或 Nest 中获取公开的 `TraceService`，运行结束后检查 `await traces.flush(runId)`，仅 `persistence === 'saved'` 说明本进程已收到最终写入确认。业务结果、执行状态和持久化分别评估。未知状态不回填，跨身份读取或失败后读到内存副本都不能证明保存成功。见[接入和迁移](./upgrade-3.0.md)。

## 排查助手说成功但没有结果

1. 用 `queryCapability` 及当前上下文核对 Agent 引用和 Skill 注册。只知道名称不能证明分派成功。
2. 从应用已授权读取的 Trace 按 runId 调用 `observeCapabilityRun`。核对能力、部署版本与实际执行步骤。旧 Trace 缺少标记时不得从当前声明倒推。
3. 独立检查执行、结果字段和最终回答。评测候选经审核后再用 `compareCapabilityRuns` 比较两个版本。缺少审核或不可比时保留结论空缺。编程助手不得自行批准自己生成的业务预期。
4. 仅在 Elpis 源码仓库执行 `npm run build` 与 `npm run verify:project.query` 可以复现 HTTP 和业务 Agent 共用项目摘要、额外字段导致失败的例子。交接只给出脱敏证据、当前版本、未解决问题及复验方法。

## 核对实际访问和回答

假设 A1 和 B9 的库存都是 7。即使模型请求 A1，Skill 也返回 7，仍要从受信业务记录确认实际读取了哪件商品。“并非 A1 库存 7”也能命中片段“库存 7”。涉及业务结论时，使用下列严格规则。

```js
const { capabilityReviewId, compareCapabilityRuns } = require('@fsiaonma/elpis/nest');

// 审核方根据独立业务约定制定，禁止从待测结果生成。
const rule = {
  capabilityId: 'stock.read',
  skill: 'read-stock',
  expectedResult: { sku: 'A1', available: 7 },
  business: { target: 'A1', scope: 'member-1:north:read', answer: 'A1 库存 7' }
};

// 审核时保存审核标识、规则及独立决定。生成标识本身不会批准候选。
const reviewId = capabilityReviewId(candidate, rule);
```

应用在授权后的实际取数处记录 `CapabilityExecution`。从 `SkillContext.runId` 取得所属运行，能力和部署版本由服务端确定，`target` 是实际查询对象，`scope` 是可稳定比较的脱敏标记，须涵盖本次审核关心的身份、租户和权限。示例使用合成标记。不要把令牌、原始身份或完整查询写进步骤、模型输入或对外报告。

```js
// 仅展示记录格式。传入两轮完整记录，不能筛掉不符合预期的读取。
const executions = [
  { runId: 'run-old', capabilityId: 'stock.read', revision: 'inventory-v1', target: 'B9', scope: 'member-1:north:read' },
  { runId: 'run-new', capabilityId: 'stock.read', revision: 'inventory-v2', target: 'A1', scope: 'member-1:north:read' }
];
// 回放时从受信渠道加载原决定与规则，不能为旧确认补写新标识。
const report = compareCapabilityRuns({ candidate, reviews, rule, before, after, executions });
```

| 返回 | 使用方式 |
| --- | --- |
| `not-reviewed` | 缺少独立确认、存在冲突或判据已变更。回到审核环节 |
| `incomparable` | 证据不完整、重复读取、委派归属不清、输入或版本不可比。检查原记录，子运行用自己的 Trace 和候选 |
| `fixed` / `regression` | 失败转通过 / 通过转失败。检查两轮执行状态、`targetMatches`、`scopeMatches`、`resultMatches` 和 `answerMatches` |
| `still-failed` / `still-passed` | 两轮均失败 / 两轮均通过。失败原因可能不同 |

严格模式逐字比较完整回答，包括空格和标点。需要判断自然语言等价性时另行审核。框架检查记录一致性，无法自行证明取数审计真实、完整或审核人有权批准。缺少取数记录时，即使 Trace 表明 Skill 失败，两轮严格比较仍返回 `incomparable`，可用 `observeCapabilityRun` 查看失败步骤。

未传 `business` 和 `executions` 时保留原有结果比对和回答片段匹配。旧审核不能直接用于严格验收。源仓库运行 `npm run build` 后，可用 `_ENV=local ./node_modules/.bin/mocha test/ai/business*.test.js` 复验反例。独立安装时在复制出的库存示例运行 `node agent.js`。

## 可交给下一次会话的任务

> 核对当前分支和工作区，先读应用的 AGENTS.md 与 SDD。找出 stock.read 的所有已知入口。确认北仓库存权限、最小返回字段和拒绝时读取次数。先审查现有命令，再在隔离环境运行普通与 Agent 两种检查。报告已验证事实、覆盖缺口和复验步骤。没有授权不得操作线上数据。
