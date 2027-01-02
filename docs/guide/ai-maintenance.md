# 让 AI 接手一项业务

编程助手负责查明规则、修改程序和复验。运行在应用内的 Agent 负责为已授权用户执行操作。两者都不能从声明或模型回答推断权限。

<div id="stock-replay"></div>

## 从库存例子开始

一位助手说“已完成”，但它有权查库存吗？这是单独的仓库示例。请在 [Elpis 源码](https://github.com/fsiaonma/elpis) 旁建一个空练习目录，确认 `../elpis/examples/stock` 存在，再用 Node.js 22.12.0 及以上版本执行以下命令。自己的项目无需复制任何示例。示例使用固定模型和合成数据，无需模型密钥、数据库或 Docker。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis
cp -R ../elpis/examples/stock ./stock
cd stock
node check.js
node agent.js
```

| 关键输出 | 怎么判断 |
| --- | --- |
| `stock.read OK` | 普通服务拒绝越权读取。允许读取时只返回商品编号和数量。 |
| `stock.read failed -> succeeded` | 第一版助手两次都说完成。服务端先拒绝、再授权，只有第二次读到库存。 |
| `stock.read answer-mismatch -> passed (fixed)` | 对比两版获准读取的运行。修复版依据工具结果回答 A1 库存为 7。 |

## 从普通服务接入 Agent

这是一条独立练习，配合[给应用增加 Agent 的对话](https://fsiaonma.github.io/elpis/#guide/collaboration.md#给应用增加-agent)使用。沿用上文源码仓库旁的目录布局，先在空目录执行 `npm init -y` 和 `npm install --save-exact @fsiaonma/elpis`。已经安装过的读者可以回到含 `node_modules/` 的练习根目录。只在新建的 `service/` 中操作，不修改安装包。

**先验证普通服务。** 读过源码仓库的 `examples/stock/` 后，复制规则、声明、服务和普通测试。若已有同名目录，换一个空目录开始。

```sh
mkdir service && cd service &&
sample=../../elpis/examples/stock &&
mkdir src &&
cp "$sample/README.md" "$sample/check.js" "$sample/elpis.capabilities.json" . &&
cp "$sample/src/stock.js" src/ &&
node check.js
```

看到 `stock.read OK` 后停在 `service/`。此时声明已提到 `read-stock`，目录里还没有 Skill 和 Agent。打开 `src/stock.js` 核对授权、取数和返回字段，再审查源码仓库的两个待加文件。让助手操作时，下面的步骤交给它执行一次即可。

**确认后增加入口。** 在同一个 `service/` 中执行。若目标文件已存在，先检查来源和内容，不要覆盖。

```sh
sample=../../elpis/examples/stock
test ! -e src/stock.skill.js && test ! -e agent.js &&
cp -n "$sample/src/stock.skill.js" src/ &&
cp -n "$sample/agent.js" . &&
node check.js && node agent.js
```

`src/stock.skill.js` 把服务端调用者交给原来的 `stock.invoke`。`agent.js` 用临时 Job 装配 `clerk`，用固定模型触发真实 Skill 调用，结束后清理临时应用。普通测试仍应通过。

| 看 `agent.js` 的哪一步 | 可核对的结果 |
| --- | --- |
| `verify` 检查注册、版本和实际步骤 | `binding matched`。再看 `reads() - previous`，无权为 0，有权为 1。 |
| `savedTrace` 等待保存并按运行 ID 读回 | `trace saved`。执行完成和记录保存各有断言。 |
| `main` 对比两个获准版本 | 第一次已读到 7 却只说“已完成”。按实际结果回答后，出现 `answer-mismatch -> passed (fixed)`。 |

数字和返回字段由脚本断言，终端只输出摘要。这里的身份与审核决定是模拟值，未验证真实用户登录或线上模型。接入自己的系统前另查[应用授权](https://fsiaonma.github.io/elpis/#ai/api.md#接入受信身份)。

## 让编程助手查清依据

Elpis 内置五项维护工具。这里直接执行本地样例脚本。你也可以按问题深入阅读。

- 改代码前用 [Context](https://fsiaonma.github.io/elpis/#guide/context.md) 找规则，用 [RepoMap](https://fsiaonma.github.io/elpis/#guide/repomap.md) 发现新增调用方。
- 让两个入口通过 [Core](https://fsiaonma.github.io/elpis/#guide/core.md) 共用授权。需要限制任务执行环境时另行配置 [Sandbox](https://fsiaonma.github.io/elpis/#ai/sandbox.md)。
- 用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 查一次实际执行，用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 比较修复前后的回答。

下面使用开头的 `stock/` 完整示例。若刚做完分步接入练习，可留在已加完两个文件的 `service/`，两份副本任选其一。实际项目请切换到声明所在应用的根目录，使用应用自己的 CLI。

```sh
CLI=../node_modules/.bin/elpis
"$CLI" --help
"$CLI" capability list
"$CLI" capability show stock.read
"$CLI" capability verify stock.read
```

只读取受信目录中可公开的声明。查看 `src/stock.js`、`src/stock.skill.js`、规则和独立用例。离线查询的 `registration: unknown` 表示还没有检查当前运行时。即便引用齐全，`acceptance: not-run` 仍表示尚未执行业务验收。若返回 npm 命令，先核对脚本、权限与数据范围。

## 变更前查影响

先在样例目录中验证快照。要了解为什么需要重扫范围，参阅 [RepoMap](https://fsiaonma.github.io/elpis/#guide/repomap.md)。

```sh
"$CLI" capability snapshot > candidate.json
cat candidate.json
```

人工复核引用、范围和来源，确认没有敏感数据后，在空白示例中保存。已有项目先与原文件比较并保留旧版本。

```sh
cp candidate.json elpis.impact.json
"$CLI" capability snapshot --check
"$CLI" capability impact stock.read
"$CLI" capability impact stock.read --strict
```

示例的 `analysis.sources` 只含 `src`。可看到 Skill 的直接导入和两条依据。`check.js` 位于根目录，仍须另验。查询不会读取其他目录来猜测遗漏的调用方。可以用 `--strict` 重扫选定能力的声明范围。

| 操作 | 检查内容 | 结果怎样使用 |
| --- | --- | --- |
| `impact stock.read` | 比对已记录的声明和文件，`coverage.rescan` 为 `not-run` | 适合快速定位。新增调用方后仍可能显示 `matched` |
| `impact stock.read --strict` | 重扫目标能力当前声明的来源，验证引文，比较该项 v1 摘要 | 退出 0 且 `impact.state` 为 `matched` 时使用已覆盖的位置。退出 3 时旧位置会被隐藏 |
| `snapshot --check` | 重建所有选取分析的能力并比对完整文档 | 适合全项目复验。同一个文档保持一致时仍可能有动态目标未核实 |

**先看范围，再用位置。** 比如新增 `src/report.js`，其中直接导入 `./stock`。即使 `coverage.recorded` 仍是 `matched`，严格重扫的 `impact.state` 也应是 `stale`。运行 `capability snapshot` 查看候选，核实新增引用与业务政策后再保存和复验。旧快照不会被这些命令改写。

- `coverage.rescan` 为 `completed` 时，查看 `scan.sources`、`files`、`imports` 和 `ignored`，分别表示当前来源目录、扫描的源码文件数、指向目标文件的直接引用位置数、跳过的隐藏项和依赖或产物目录项数。`elapsedMs` 是本次重扫耗时。v1 没有存储历史目录清单，目录增减需人工比对。
- `scan.dynamic` 统计无法确定目标的动态加载和已识别的批量导入，`unresolved` 统计范围内无法唯一解析的相对引用，`uncoveredEntries` 统计未在扫描文件中找到的声明源码入口。任一非零都阻止严格通过，尚不能断定这些位置调用了目标。前两类在 `scan.review` 最多列出 16 个本轮文件和行号。检查对应源码，不要自动执行表达式。
- `scan.nonRelative` 包括包名、内置模块及可能的别名，不猜测它们指向的文件。`coverage.limits` 提醒维护者另查范围外目录、跳过项、间接依赖、未引用内容和运行时装配。路径明确的延迟导入、类型引用仅证明语法依赖。
- `not-configured` 表示没有分析配置。`failed` 时根据 `coverage.error` 检查来源权限、解析、路径歧义或引用唯一性。缺失或损坏的记录也不能提供位置。命令用法错误退出 2，能力选取或声明读取错误退出 1。

**减少重复声明。** 在 `analysis.knowledge` 中，应用可写 `{ "category": "business_rule", "title": "可用库存" }`，前提是规则文件中这段公开文字仅出现一次且已经审核。需要单独定位时保留 `quote`，无匹配或重复会失败。应用仍负责选择规则、标题、契约、授权和验收标准。行号、引用位置和摘要由框架提取。

程序调用可用 `queryCapabilityImpact('stock.read', definitions, ctx, { strict: true, expectedRevision: 'inventory-v2' })`。无需核实部署版本时省略 `expectedRevision`。传入含 `analysis` 的完整声明，`loadCapabilityDefinition` 的公开投影不含分析配置。严格查询会同步读取和解析本地文件，适合维护脚本与 CI，请避开在线请求路径。

## 按 SDD 交付

先和[编程助手](https://fsiaonma.github.io/elpis/#guide/collaboration.md)确认范围，再记录各阶段的依据。

| 阶段 | 需要留下的内容 |
| --- | --- |
| spec | 写清对谁开放、输入、结果、禁止公开的字段和独立判据。例中拒绝访问时读取数为零 |
| plan | 追踪两个入口和实际注册，确定最小改动、未知项和回退方式。检查是否有未经过同一授权的旧路径 |
| tasks | 一次选择一项。冻结成功、拒绝、缺失和错误结果的用例及命令，保留基线 |
| implement | 先复现失败，再改实现。重新构建后按原条款验收。保存变更、运行环境、失败重试和未验项 |

在样例中单独运行 `node check.js` 和 `node agent.js`。一个检查普通服务，一个在临时 Job 实际装配并读取落盘 Trace。两者共用 `bindCapability` 的解析、授权、执行与投影。输入中的身份字段没有授权效力。本例保留读取次数，真实项目须由服务端提供可信身份并关联独立审计。

## 核对当前应用实际装配

先确认[业务能力](https://fsiaonma.github.io/elpis/#guide/capability.md)与执行绑定的关系。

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

用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 对照部署版本和实际步骤。

完整步骤由受信服务端读取，浏览器只接收摘要。先独立核实身份和运行归属。在 Job 或 Nest 中获取公开的 `TraceService`，运行结束后检查 `await traces.flush(runId)`，仅 `persistence === 'saved'` 说明本进程已收到最终写入确认。业务结果、执行状态和持久化分别评估。未知状态不回填，跨身份读取或失败后读到内存副本都不能证明保存成功。见[接入和迁移](./upgrade-3.0.md)。

## 排查助手说成功但没有结果

1. 用 `queryCapability` 及当前上下文核对 Agent 引用和 Skill 注册。只知道名称不能证明分派成功。
2. 从应用已授权读取的 Trace 按 runId 调用 [Observe 的 `observeCapabilityRun`](https://fsiaonma.github.io/elpis/#guide/observe.md)。核对能力、部署版本与实际执行步骤。旧 Trace 缺少标记时不得从当前声明倒推。
3. 独立检查执行、结果字段和最终回答。评测候选经审核后再用 `compareCapabilityRuns` 比较两个版本。缺少审核或不可比时保留结论空缺。编程助手不得自行批准自己生成的业务预期。
4. 仅在 Elpis 源码仓库执行 `npm run build` 与 `npm run verify:project.query` 可以复现 HTTP 和业务 Agent 共用项目摘要、额外字段导致失败的例子。交接只给出脱敏证据、当前版本、未解决问题及复验方法。

## 核对实际访问和回答

用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 将实际访问、返回字段和回答分别与预期比较。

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

按[协作指南](https://fsiaonma.github.io/elpis/#guide/collaboration.md)说明允许读取和修改的范围。

> 核对当前分支和工作区，先读应用的 AGENTS.md 与 SDD。找出 stock.read 的所有已知入口。确认北仓库存权限、最小返回字段和拒绝时读取次数。先审查现有命令，再在隔离环境运行普通与 Agent 两种检查。报告已验证事实、覆盖缺口和复验步骤。没有授权不得操作线上数据。

### 本地历史请求

审核生成项目的脚本后，对合成数据显式运行 `npm run delivery -- --record`。保留输出中的 requestId 或 runId。换进程后运行 `npm run delivery:inspect -- <id>`，按该次请求的入口、分派与授权投影重新判断。查不到时保留缺口。读取不会重跑业务或启动服务。

受控应用在服务端给已有 `createDeliveryInspector(scope, options)` 传入固定私有目录 directory 和 mode。首次仅在获准后用 record，后续用 inspect。沿用同一应用、主体、通道和当前授权策略，AI HTTP 每次重新解析 ai.access，Job 必须有可信 authorizeTrace 关联。选填 answer.project 只允许放行经审批的合成标量，expected 由独立规则提供。检查 history 标记，保存回执只说明原运行。当次查询不能证明当前部署仍通过。

本地目录由受信服务管理，模型和普通调用者不得指定、读写或替换目录。模板仅用本地合成数据，.elpis/inspection 不纳入源码或交接，按授权期限清理。文件记录不充当独立审核或生产审计。

### 在自己的能力上验收

修改后用本地 `elpis delivery <id> --plan` 只读核对候选调用方、覆盖缺口和本地测试。快照过期时经授权可单独运行局部回归，正式验收仍须重审，不能自行覆盖原快照。

在应用根目录用已安装的 elpis 运行 `capability verify employee.transfer`。文件检查始终是 `acceptance: not-run`。先看 delivery.local 中的测试文件和命令。优先使用能力脚本，suite 只说明有项目测试。审查脚本、前后钩子和数据权限后单独运行，记录实际覆盖的原例、相邻对象和拒绝用例。缺少审核依据时保留缺口。项目已有 `elpis.delivery.cjs` 时，delivery.command 给出单独运行的参数。审查这个文件、它加载的代码、数据范围与副作用，获准后才执行 `elpis delivery employee.transfer`。模板也支持 `node delivery.cjs employee.transfer`。命令只从应用根目录加载固定文件，运行权限与本地 Node 进程相同。

应用提供业务事实和审核来源。以下是接入已有应用的结构示例，路径和函数由应用提供。

```js
// elpis.delivery.cjs
module.exports = async id => {
  const app = await require('./local-test-app').open(id)
  return {
    revision: app.deployedRevision,
    rollback: 'restore previous lock and data copy',
    context: app.context,
    loadReview: () => require('./approved-rules').read(id),
    observe: () => app.collectChecks(id),
    close: () => app.close()
  }
}
```

loadReview 独立返回已审核的 DeliveryReview，含 id、revision、ruleVersion、reviewId、reviewer 和 expectations。每个预期含 rule、kind、value。observe 从获准执行返回 DeliveryResult 数组，每项含 id、revision、rule、kind、value、count、passed。记录实际执行次数，不能从预期生成结果。每条规则至少核对 service、authorization、data、effects。含 Skill 的能力还要提供真实运行上下文并核对 dispatch、answer。先复核严格快照。遗漏接入、装配或实测时按缺口补证，版本不符时停止。退出码 0 只覆盖已列条件，1 为发现失败，2 为未完成。

跨身份验收时，authorization 的 value 是按审核顺序排列的 AccessCase 数组，count 是实测请求数。本地单人业务可继续做局部测试，跨身份结论保留 incomplete。至少核对三个独立主体，例如本部门、外部门、匿名。每项使用服务端取得的 subject 别名、实际授权 allowed、读取对象 reads、返回对象 objects、可见字段 fields、写入数 writes 和通知数 notifications。拒绝时三个数组均为空且两个计数为零，须有实际观测。预期从已审政策取得，实测从受信取数和投影处取得。不要从请求参数、模型输入或空响应推测身份和读取次数。

例如同一份简历，核对授权用户只能看到姓名，另外两种身份拒绝且未读取。漏掉任一证据时先补观测。若未授权请求已经读取简历，即使最终响应为空，也须修复和回归。

### 换会话新增调用方

从简历分析增加推荐时，在已审 DeliveryReview.predecessors 引用旧能力的 capability、key 和 version。项目通过 handoff 提供当前 role、业务 revision、history 及同步 mayRead 判断。框架复用 readDeliveryKnowledge 核实有效性。原事实的 checks 要关联到本轮授权规则，获准的拒绝回归在本次实测里保留同一 regression 引用。不能从旧成功状态推断本轮通过。

当前能力源码范围内若直接调用另一已声明实现而未复核关联，会提示 handoff:unreviewed。静态检查不能覆盖目录外、别名或动态分派，仍要在审核中列明。缺证、撤权或过期时停止依赖旧权限的操作，先补审核。不要向助手提供被撤回的内容。
