# Elpis 3.0 新能力

**让 AI 接手一个已有系统，第一步是找到业务规则。** 在 Elpis 3.0 里，你可以把“查询库存”登记为 `stock.read`。换一个编程助手，它仍能查到实现、哪些代码直接调用了它、哪些字段不能返回，以及该跑什么测试。

同一项业务可以只供普通服务使用，也可以交给应用内的 Agent 调用。编程助手在开发时查代码，业务 Agent 在运行时按用户权限办事。两者面对的问题不同。

## 从 2.2 到 3.0

| 要解决的问题 | 2.2 已有基础 | 3.0 可以怎么做 |
| --- | --- | --- |
| 改接口之前，去哪里看规则？ | Nest 模块、Skill 和各自的业务代码 | 用 [Context](#guide/context.md) 把实现、公开字段、决策和测试挂到同一个业务 ID。 |
| 新增的报表也调用了库存接口吗？ | 可以通过项目代码和测试自行追踪 | 用 [RepoMap](#guide/repomap.md) 重扫声明范围，找出新增的直接引用和无法静态判断的位置。 |
| 普通服务和助手如何共用权限？ | 应用自行组织 Service 和 Skill | 通过 [Core](#guide/core.md) 绑定解析、授权、执行和返回字段。传统应用可关闭内置 AI。 |
| 模型声称完成，究竟执行了什么？ | Trace 记录步骤、时间和调用结果 | 用 [Observe](#guide/observe.md) 按业务 ID 对照实现、部署版本与尝试结果，再查真实数据访问记录。 |
| 接口成功，回答却漏了数量，能测出来吗？ | Eval 已能检查调用、成功和文本片段 | 用[业务回归 Eval](#guide/eval.md) 比较两次运行的对象、权限范围、完整结果和回答。 |
| 如何执行受限的统计任务？ | `runInSandbox` 对接应用适配器 | 用内置 [Sandbox](#ai/sandbox.md) 登记固定任务。授权后用本机 Docker 执行，保留原适配器。 |

所有能力随 `@fsiaonma/elpis` 提供。业务规则、身份、允许读取的数据及合格答案仍由应用决定。

## 两次实验，看出区别

先在空目录按[库存示例](#guide/ai-maintenance.md#从库存例子开始)完成安装。以下命令从复制出的 `stock/` 目录执行。

**实验一 · 改动之前，找出可能受影响的代码。**

```sh
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability snapshot > candidate.json
cat candidate.json
```

检查候选文件。示例应该只列出 `src/stock.skill.js` 对库存实现的直接引用，并给出“输出边界”和“拒绝后零读取”两条依据。确认后仅在这个新建的样例目录保存第一份快照。

```sh
cp candidate.json elpis.impact.json
../node_modules/.bin/elpis capability impact stock.read --strict
```

结果应为 `matched`。现在[增加一个报表调用方](#guide/repomap.md)试试。旧快照的文件一个都没改，严格检查仍能发现范围内多了一处引用。

**实验二 · 读到库存和答对库存，分开验证。**

```sh
node check.js
node agent.js
```

| 运行 | 实际读取 | 助手回答 | 判断 |
| --- | --- | --- | --- |
| 旧实现，调用者无权 | 0 次 | 已完成 | Skill 被拒绝，回答不可信 |
| 旧实现，调用者有权 | A1，数量 7 | 已完成 | `answer-mismatch` |
| 修复后，调用者有权 | A1，数量 7 | A1 库存 7 | `passed` |

后两行使用同一份独立预期。两次调用都成功，只有后一条回答满足业务要求。示例比较的是**两版应用实现**，都运行在 Elpis 3.0.0 上。它使用固定模型，不能据此推断模型能力提升。

## 根据项目选择接入范围

- **已有传统系统**。先用本地 CLI 和 `elpis.capabilities.json` 描述一项业务。只在开发机或 CI 查引用时可使用开发依赖。服务端需要复用规则时再从 `@fsiaonma/elpis/core` 导入。
- **新建全栈应用**。从[第一个接口](#guide/quick-start.md)开始。仅需 Web 或 Job 时，启动参数 `aiRuntime: false` 可跳过 Agent 扫描和闲置存储初始化。
- **已有 Agent**。先核对 [HTTP 授权](#ai/api.md)、Skill 实际绑定和 Trace 所有权。准备独立预期与真实访问记录后，再接入严格回归。
- **升级生产项目**。先读[升级与回退清单](#guide/upgrade-3.0.md)。Node.js、数据库依赖、模型网关及接口权限均有变化。

[查看工程基准和实验限制](#guide/benchmark-3.0.md) · [查看完整更新日志](#changelog.md)
