# DX-01 · 复验记录

[复核结论](dx-01.md) · [任务板](tasks.md#dx-01-施工单) · [验收条件](spec.md#dx-01-验收条件)

2026-12-29 · 本地 main `3055d193a6be54108af8dc3563ed7ae3915d5dc8` · macOS arm64 · Node.js 22.22.0 · npm 10.9.4。核对 `refs/tags/v3.0.0` 的提交为 `8f68df0`。从标签到本轮基线，`app/`、`config/`、`model/`、入口、包清单和锁文件无差异，库存样例仅 README 有变化。运行结论按 3.0.0 的交付边界记录。

## 仓库复验

用锁文件核对 767 项已安装依赖，版本一致，未缺必需项。`npm ls --depth=0` 通过。未对主工作区重装依赖。先构建并检查声明与脚本，后执行用例。

```sh
npm run build
node dist/cli.js --help
node dist/cli.js capability list
node dist/cli.js capability show project.query
node dist/cli.js capability verify project.query
node dist/cli.js capability impact "调整项目摘要的首页字段" --strict
node dist/cli.js capability snapshot --check
_ENV=local node_modules/.bin/mocha 'test/capability/*.test.js' test/job/runtime.test.js 'test/ai/*.test.js'
npm test
npm run lint
```

| 检查 | 观测 | 能说明什么 |
| --- | --- | --- |
| 构建、Lint | 通过 | 可在当前源码和依赖上复验。 |
| `list / show / verify` | 找到 `project.query`，四类引用为 `present`，注册 `unknown`，验收 `not-run`。 | 文件存在，命令没有运行示例或检查部署。 |
| 严格影响查询、全量快照 | 指定目录内 4 个文件、1 处直接引用、3 条依据，重扫 `completed`，两项均为 `matched`。 | 仅限已声明范围。未把非相对路径当作已解析的调用方。 |
| 专项 | 272 通过，0 失败，0 跳过，约 21 秒。 | 含 [HTTP 与 Skill 共用规则](../../../test/capability/project-query.test.js)、[装配与冲突](../../../test/capability/registration.test.js)、[上下文开关与独立 RAG](../../../test/job/runtime.test.js)、[拒绝与权限](../../../test/ai/access.test.js)、[持久化失败](../../../test/ai/trace-persistence.test.js)、[独立业务回放](../../../test/ai/business-replay.test.js)、[内置 Sandbox](../../../test/ai/builtin-sandbox.test.js)。 |
| 全量 | 406 通过，0 失败，0 跳过，约 41 秒。 | 包含上述专项和[归档消费测试](../../../test/release/package.test.js)，不叠加计数。 |
| 文档一致性 | 对照基线逐项核对 28 个编号、优先级和状态，仅 DX-01 完成。Part 6 与总索引的 140 处本地引用含 15 个章节锚点均通过。 | Part 1 至 Part 5 的 104 个已跟踪文件无改动。 |

## 正式归档与独立进程

使用本机保留的 `fsiaonma-elpis-3.0.0.tgz`。用 Node 的 `createHash('sha512')` 读取原始字节，转为 Base64 并加 `sha512-` 前缀，与[正式发布记录](../release/v3-23-npm-results.json)的 `publish.integrity` 一致。在仓库外创建空 npm 应用，设置 `ARCHIVE` 为核验过的归档绝对路径。

```sh
npm install --offline --ignore-scripts --save-exact "$ARCHIVE"
for suffix in /core /nest ''; do
  node -e "console.log(Object.keys(require('@fsiaonma/elpis'+process.argv[1])),Object.keys(require.cache))" "$suffix"
done
cp -R node_modules/@fsiaonma/elpis/examples/stock stock
cd stock
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability verify stock.read
node check.js
node agent.js
```

- 新进程分别观测到 `/core`、`/nest`、根入口有 3、33、36 个运行时导出。`/core` 未加载 Nest 或影响分析器。另在同一进程逐项比较，Core、Nest 对应导出引用一致，根入口只多三个启动和构建函数。导入后未生成 `.elpis`。数量仅描述此次归档。
- [随包示例](../../../examples/stock/agent.js)在固定模型下产生 `stock.read OK`（普通服务脚本）、`binding matched`、`trace saved`、`failed -> succeeded` 和 `answer-mismatch -> passed (fixed)`。权限变化与同权限下的两版回答分别比较，不计作模型增益。

## 额外反例与复现条件

1. **声明与执行**。加载库存定义，对比原始 JSON，加载结果不带 `analysis`。用 [Core](../../../app/capability/execution.ts) 绑定计数读取，输入自报允许，授权函数分别返回 `false`、字符串 `"true"` 和数字 `1`。三次均拒绝，读取 0 次。显式布尔真后只读一次，`present` 只返回 SKU，内部字段没有外发。
2. **范围与时效**。在样例副本生成并复核第一份快照，只扫描 `src`。根目录增加 `outside.js` 直接引用库存实现，严格结果仍匹配并列出 `outside-sources`。随后 `src/report.js` 新增同一引用，快查仍匹配，严格重扫找到 2 处并返回 `stale`、退出 3。复核后替换副本快照，严格检查恢复匹配。[对应回归](../../../test/capability/freshness.test.js)。
3. **已注册但未标记**。将仓库示例的 [Agent](../../../examples/project-query/app/agents/project-assistant.agent.ts) 和 [Skill](../../../examples/project-query/app/skills/project-query.skill.ts) 用 TypeScript 转成 CommonJS，放在空应用的 `dist/agents` 和 `dist/skills`，复制[完整声明](../../../elpis.capabilities.json)。在只调用 `queryCapability('project.query', definitions, ctx, { expectedRevision: 'review-1' })` 的本地 Job 中切换 `bootstrap.aiRuntime`。关闭时引用者为 `null`，注册和核验均为 `unknown`。开启时找到 `project-assistant`，注册 `registered`，核验 `unmarked`。测试只核实装配，未请求模型或调用该业务。受权执行另由仓库的项目摘要套件验证。

## 失败、跳过与风险

- 首次离线安装在 npm 缓存创建临时目录时收到 `EPERM`，按环境权限重试同一条离线命令通过。未改缓存所有权。保留既有的 `inflight`、`glob`、`superagent` 弃用提示和前端 i18n 文件模块类型提示。未据此认定新的漏洞。
- 本轮没有改变运行逻辑，复用既有回归并增做隔离实验。未重测 Docker 或数据库实机、外部模型和真实用户。没有查询线上版本或安全公告。普通 Sandbox 测试不证明本机 Docker 可用。
- 上轮空项目首页 500、版本文案不一致仍待各自任务处理。本轮没有跑官网端到端、修改页面或作发布决定。静态范围、元数据、应用取数和模型收益分别保留边界。
