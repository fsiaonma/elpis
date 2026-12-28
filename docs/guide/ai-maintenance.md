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

## 排查助手说成功但没有结果

1. 用 `queryCapability` 及当前上下文核对 Agent 引用和 Skill 注册。只知道名称不能证明分派成功。
2. 从应用已授权读取的 Trace 按 runId 调用 `observeCapabilityRun`。核对能力、部署版本与实际执行步骤。旧 Trace 缺少标记时不得从当前声明倒推。
3. 独立检查执行、结果字段和最终回答。评测候选经审核后再用 `compareCapabilityRuns` 比较两个版本。缺少审核或不可比时保留结论空缺。编程助手不得自行批准自己生成的业务预期。
4. 仅在 Elpis 源码仓库执行 `npm run build` 与 `npm run verify:project.query` 可以复现 HTTP 和业务 Agent 共用项目摘要、额外字段导致失败的例子。交接只给出脱敏证据、当前版本、未解决问题及复验方法。

## 可交给下一次会话的任务

> 核对当前分支和工作区，先读应用的 AGENTS.md 与 SDD。找出 stock.read 的所有已知入口。确认北仓库存权限、最小返回字段和拒绝时读取次数。先审查现有命令，再在隔离环境运行普通与 Agent 两种检查。报告已验证事实、覆盖缺口和复验步骤。没有授权不得操作线上数据。
