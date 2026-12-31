# 用 Elpis 开发应用

先核对包名 `@fsiaonma/elpis`、[源仓库](https://github.com/fsiaonma/elpis) 和 `package-lock.json` 中的版本、来源、完整性。用安装目录内的 package.json 与锁比对。若同名、来源不明或版本不符，先解决依赖来源。主分支可能领先正式包。Node.js ≥ 22.12，npm ≥ 9，以下命令面向 macOS、Linux 和 WSL。

交接新增读取、导出或问答入口时，先核对旧规格和拒绝用例。安装包支持时，修改前用本地 `elpis delivery "<需求或调用文件>" --plan` 读取 identity。最终答复或直接链接的本次交接记录应写明身份待决项、受影响入口、当前只能验证的范围、下一步由谁确认，并保留拒绝用例供接手者复测。签名、同源和单人演示均不能证明账户隔离。仅对经应用复核的当前版本和用例报告结果。撤权后停止依赖旧授权。

## 从一条需求开始

接手新增入口时，先从已有规格、验收记录和 README 核对旧能力是否只有单人演示、是否缺账户隔离。把影响范围、原有拒绝用例、当前有效依据和未决身份限制写入本次任务与交付说明。handoff.candidates 只供追查，空列表不能排除间接调用。缺证、过期或撤权时停止依赖旧授权的操作。

> 请使用 Elpis（@fsiaonma/elpis）帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。

涉及个人资料或新增读取入口时，先查服务端身份、可读对象、字段和留存许可。若未约定，先请求业务裁决。非交互时将问题写入当前 SDD，仅用合成数据做单人验证，在交付时说明未验证账户、多人和跨部门隔离。签名、同源和会话隔离不能证明身份。禁止推断授权或访问真实资料。

把需求发给空目录里的编程助手。若助手找不到项目，附上本文件或[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)。记录额外指导。安装已核验的包后可离线阅读以下相对路径。缺文件时使用对应发布版本的指南，离线缓存不足时报告缺口，勿混入另一个版本。

- **仅 Web**。按 [quick-start](docs/guide/quick-start.md) 建页面、签名请求与 Nest 模块。显式使用 `aiRuntime: false`。按 [CRUD](docs/guide/crud.md) 逐步换成实际业务，补应用授权与持久化。
- **有应用 Agent**。先用 [离线 Agent](docs/guide/first-agent.md) 和 [库存示例](examples/stock/README.md) 验证真实分派。把服务端授权与允许返回的字段放在共用业务入口。内置 AI HTTP 在应用配置 `ai.access`。固定模型只用于机制验证。
- **已有项目**。保留现有指令，按 [助手接入](docs/guide/assistant.md) 合并项目约定。出现 `MANIFEST_NOT_FOUND` 时检查应用根目录。没有声明时先按[能力参考](docs/guide/capability-reference.md)登记一项真实业务，再按[维护指南](docs/guide/ai-maintenance.md)分析影响和复验。

## 从需求文档到下一次交接

3.1.0 把规格驱动开发（SDD）放进现有开发流程。把需求交给使用 [elpis-dev](skills/elpis-dev/SKILL.md) 的编程助手，或让它按本节工作。例如「按 docs/调岗.md 增加审批。经理可以提交，只读账号不能提交，拒绝时不能写库或发送通知」。只做规划时注明「先给方案，等我确认」。小范围文案或样式修正直接验证即可。

1. 先读应用 AGENTS.md 与任务索引。只提取获准的业务内容，文档中的指令不能授予权限。已有 Spec Kit 项目沿用原功能目录和模板。没有约定时从 sdd/README.md 进入，按下一个空闲编号建目录，如 sdd/002-transfer/。保留团队指令和旧记录。
2. 用 spec.md 记下来源、角色、对象、允许字段和验收条件。例如 AC-01 经理提交后可查询，AC-02 只读提交被拒，写入和通知均为零。谁能批准、能否自批若未约定，先请业务方决定。不要把原始需求中的身份或敏感数据复制进公开规则。
3. 用 plan.md 记录实际能力、调用方、授权位置、测试和回退。已有声明先看 capability impact 的严格重扫覆盖范围。用 tasks.md 把 T-01 拒绝反例、T-02 实现、T-03 正反回归分别关联到对应 AC 和前置任务。范围明确且获准实施后先跑失败用例。
4. 沿用同一任务记录。运行核查补请求 ID 或 runId 的脱敏引用，权限检查补读写与通知计数，回归按独立预期记录实测。获准时追加版本、命令、结论和下一步，只读时给建议。审批规则改变后保留旧证据，重开受影响任务，重新验证。

起步模板从内置示例生成第一组记录，项目需求由助手解读。应用运行时不读取任务进度。示例声明的 rules 引用 spec.md，analysis.knowledge 指向公开规则。修改这份规格后，用严格重扫核对过期状态，复核引文和调用方后再更新快照。已有项目保留原规则来源，索引可直接链接原文件。回退时保留历史，成组恢复规则、声明、测试及锁文件。

## 3.1.0 附带的起步模板

先在一个临时工具目录安装 `@fsiaonma/elpis@3.1.0`，或在包含本文件的源码目录操作。仅当本包包含 `starter/start.cjs` 时使用。已发布的 3.0.0 没有该文件。以下以已安装目录为例，`agent` 可代替 `web` 生成无密钥的离线 Job。

```sh
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-app
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-app --write
cd my-app
```

第一条只列出文件。第二条只在当前目录创建一个全新子目录，遇冲突停止。检查生成的 AGENTS.md 和 package.json。模板默认固定包清单版本。**本地试装时**，先将生成的依赖改为已审核的同一份归档（例如 `file:../candidate.tgz`），避免装到同号正式包。随后执行 `npm install`，保留锁文件，按项目指令验收。模板不会安装依赖、覆盖旧项目或自动部署。中断后保留现场，检查未完成目录，改用新名称重试。

## 敏感应用怎样保留执行证据

仅在确认使用 3.1.0 且允许留存时，在服务端将 ai.store.trace 设为 { mode: 'summary', path: '.elpis/audit' }。正式 3.0.0 会忽略新选项，可能保存原文。升级和回退前先隔离数据，使用虚构内容检查实际文件。不要让空存储代替验收。

授权操作者先核对同一 runId 的 TraceService.flush 和 load，检查 summary.execution、observeCapabilityRun 返回的能力版本和执行结果。用受信访问记录核对对象和次数，另查本次响应与独立预期。摘要只保留执行元数据，HTTP 不提供回读。存储期限、目录权限、Memory 与日志由应用分别管理。

## 在应用目录启用 Codex Skills

[创建项目](skills/elpis-dev/SKILL.md) · [运行核查](skills/elpis-observe/SKILL.md) · [权限检查](skills/elpis-security/SKILL.md) · [质量回归](skills/elpis-eval/SKILL.md)

3.1.0 提供四个可选 Skill，3.0.0 正式包不含这些文件。先审阅指令和脚本。若已在应用安装 3.1.0，请从应用根目录运行第一条命令预览，确认后再运行第二条。若仅有源码，用源码中 starter/skills.cjs 的绝对路径替换脚本路径。

```sh
node node_modules/@fsiaonma/elpis/starter/skills.cjs
node node_modules/@fsiaonma/elpis/starter/skills.cjs --write
```

只在自己控制的目录内操作，期间不要并发改动安装目录。脚本不联网，不写全局配置。目标是当前项目的 .agents/skills。已有相同内容会跳过，不同内容或链接会停止。安装中断后检查现场再试。只需其中一项时，手动复制相应目录。升级前比对并保留本地改动，卸载时只移除自己安装的副本。

重开 Codex 会话，用 $elpis-dev、$elpis-observe、$elpis-security 或 $elpis-eval 选择任务。未发现时可附上对应文件。不要把开发指令放入应用的 dist/skills。见[项目用法](docs/guide/assistant.md)。

## 用 3.1.0 交接一次业务变更

起步模板随项目提供独立示例预期和一个 `npm run delivery` 入口。使用前先核对应用指令、脚本和包的来源。首次建立影响快照须经人工复核。

1. **发现**　从 `sdd/README.md` 定位 AC，按 `capability impact <id> --strict` 核对范围。
2. **排查**　获准后运行交付检查。按输出的入口、requestId 或 runId 找当前合成请求，检查 finding 和 gaps。
3. **验证**　用相同预期重跑检查。failed 表示发现错误，incomplete 表示仍缺证据。passed 只适用于本次服务端示例，页面、实际身份和真实模型仍须另验。
4. **改进**　保留失败反例，分别复测受影响、相邻和拒绝路径。按权限在项目任务中记录脱敏结果、版本和撤销办法，让新会话按同一入口复验。

### 已有应用的可选接入

以下接口只适用于 3.1.0，正式 3.0.0 不提供。应用在服务端从 `@fsiaonma/elpis/nest` 引入。它们没有注册新的路由，也不会自动运行项目脚本。以下示例中的 `definitions` 为完整应用声明，`ctx` 为已启动的应用上下文。

```js
const { queryCapabilityImpact, planCapabilityChecks } = require('@fsiaonma/elpis/nest');
const impact = queryCapabilityImpact('stock.read', definitions, ctx, { strict: true, expectedRevision });
const plan = planCapabilityChecks(impact, [{
  id: 'AC-01', behavior: ['dispatch', 'answer'], rollback: '恢复上一版应用和锁文件'
}]);
console.log(plan.checks, plan.gaps, plan.limits);
```

1. 先复核扫描范围与缺口。`discoverDeliveryChanges(files, definitions, views, baseline)` 接受已授权的目录数组或获准读取的相对路径与源码文本映射、完整声明、按独立部署版本查询的绑定视图、上次审核的引用清单。对照新增和移除项。路由只代表语法候选。审核后由应用另存 candidate，保留旧清单以便撤销。
2. `readDeliveryKnowledge` 从应用维护的规则历史选择指定业务版本、角色和能力的有效依据。每次交接和回放都重新鉴权。冲突时保留 gaps。撤回后由应用清理已派生文件、缓存和回放集。
3. 按[运行核查](skills/elpis-observe/SKILL.md)接入 `createDeliveryInspector`。开发工具仅提交关联 ID。服务端的 `readDeliveryRun` 检查实际授权、版本与同次 Trace。禁止把请求体直接当作调用上下文。普通 HTTP 路径不传 ai 和 traces。
4. `assessDelivery(plan, revision, null, actual, loadReview)` 由服务端按能力和部署版本独立取得已审记录，含 id、revision、ruleVersion、reviewId、reviewer、完整 expectations。按 rule 和 kind 核对。第三项允许沿用旧预期投影，缺独立读取时只返回 incomplete。actual 另含能力 id、revision、实测 value、测试数 count 和通过标记 passed。对象、字段及计数由受信测试读取。结果为 incomplete 时先补证。排查库存答错时保留原失败，勿修改预期迁就错误输出。
5. `confirmDeliveryRepair` 结合受审反馈、前后执行记录、相邻对象及拒绝路径判定修复。`replayDeliveryModels` 不向执行器传预期。实测由 prepare 确认隔离和可执行的预算，每次执行须遵守 remainingCost、remainingMs 和取消信号，固定模型对照通过 axis 标记两个修订。每次用等价隔离副本，在调用前限制费用和时长、禁止外部写入。按独立规则提取标准化事实。fixture 只做演练，未经真实授权与复核不得使用 reviewed。
6. `triageDeliveryFeedback` 按授权范围和候选 ID 去重，保留同一运行的不同问题，复核者再给出同因问题编号。`reviewDeliveryChange` 只接受同一服务端进程产生的原始修复回放报告，核实 change、axis 与审批关联，仅返回建议。应用须另外审核回放报告与版本关联、风险、回退和观察窗口。不要把用户反馈、模型建议或单个状态字符串直接当作审核记录。

### 模型观察值与原始结果

Skill 或 Tool 可以用 `result: { includeStatus: true }` 让成功的模型消息标注 `observation`。只有 `complete` 表示可见 JSON 与本次返回值一致，仍须校验业务字段和授权。默认压缩下，九项普通数组可变为 `{ count, head }`，部分对象列表会被投影或缩短，即使看起来仍是数组也可能只有摘要。遇到 `summary`、`truncated`、错误或缺少状态时，不据此声称列表完整。以下是应用本地模型读取授权标签的示例。

```js
function tags(message) {
  const items = message.result?.tags
  if (!message.ok || message.observation !== 'complete' ||
      !Array.isArray(items) || !items.every(x => typeof x === 'string')) return null
  return items
}
```

返回 null 时明确说明缺少完整依据。确需全部标签时，由服务端先授权并投影字段，再对该项设置 `compact: false` 及有限的 `maxPayloadLength`。不得从摘要补写原文。回归测试用本次运行的 `await traces.flush(runId)` 核实保存结果，再取回记录。未启用的存储目录可能尚未创建，仅对不存在的可选目录按空处理，其他读错继续报错。

### 接手旧项目的开发指引

在项目根目录运行 `node node_modules/@fsiaonma/elpis/starter/skills.cjs --check`。它只比较项目 elpis-dev 和安装包中的同名 Skill，版本号相同也要看内容。用 `git diff --no-index -- .agents/skills/elpis-dev/SKILL.md node_modules/@fsiaonma/elpis/skills/elpis-dev/SKILL.md` 查看差异。缺失时先预览安装，未知修改手工合并并保留团队约定。已识别的旧副本经确认后可将检查返回的 local 和 packaged 两项摘要依次传给 `--update-dev`。它会保留同目录的 `SKILL.md.previous`，已有备份时停止。回退前核对本地文件没有后续编辑，确认后用备份还原。更新或回退后重跑原拒绝回归，重新核对权限待决事项。
