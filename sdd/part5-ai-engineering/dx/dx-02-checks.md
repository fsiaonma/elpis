# DX-02 · 深链映射与复验记录

[审查结论](dx-02.md) · [逐页清单](dx-02-pages.md) · [验收条件](spec.md#dx-02-验收条件) · [施工单](tasks.md#dx-02-施工单)

2026-12-29 · 本地 `main`，基线 `bc5571a00b4a7c152f0d0e2352ff70a7f78a4d71`。macOS arm64，Node.js 22.22.0，npm 10.9.4。公开站点为 [Elpis 首页](https://fsiaonma.github.io/elpis/)。本轮只读访问和比对，未部署。

## 旧地址如何承接

主站用 `#路径.md#章节ID`。第一次访问根路径或 `#index.md` 走动态首页。其他页面先找包内路径，再按标题生成的 ID 或显式 ID 定位。**原页返回成功不能证明旧章节还能定位。** 下表的旧标题来自 `v2.2.0`、`v3.0.0` 两个正式标签，另对照 `3d0e190`。标题用当前页面的 Markdown 解析器按历史同一规则重算，实际落点用当前官网 DOM 验证。

| 版本 | 旧路径 | 旧章节 ID | 当前可对应的章节 ID | 现状 |
| --- | --- | --- | --- | --- |
| 2.2 | `ai/sandbox.md` | `sandbox-外部执行接口` | `兼容-22-的外部适配器` | 缺定位 |
| 2.2 | `ai/sandbox.md` | `在-skill-中使用` | `在-skill-中使用适配器` | 缺定位 |
| 2.2 | `ai/sandbox.md` | `超时取消和清理` | `适配器的超时取消和清理` | 缺定位 |
| 2.2 | `ai/trace-eval.md` | `trace每次运行的完整记录` | `服务端记录和公开摘要` | 缺定位 |
| 3.0 | `guide/harness-integration.md` | `五项目联动` | `22-历史演示--五项目联动` | 缺定位 |
| 3.0 | `guide/harness-integration.md` | `独立使用` | `现在如何验证` | 缺定位 |
| 3.0 | `guide/structure.md` | `30的能力模块` | `30-的能力模块` | 缺定位 |
| 3.0 | `changelog.md` | `300--待发布` | `300--2026-12-29` | 缺定位 |
| 3.0 | `changelog.md` | `300-rc219--待发布` | `300--2026-12-29` | 缺定位 |
| 3.0 | `changelog.md` | `300-rc218--待发布` | `300--2026-12-29` | 缺定位 |
| 3.0 | `changelog.md` | `300-rc217--待发布` | `300--2026-12-29` | 缺定位 |
| 3.0 | `changelog.md` | `300-rc2--待发布` | `300--2026-12-29` | 缺定位 |
| 3.0 | `changelog.md` | `rc2-试装前` | `升级前必须核对` | 缺定位 |
| 3.0 | `changelog.md` | `从-220-升级的累计变化` | `220--300` | 缺定位 |
| 3.0 | `guide/upgrade-3.0.md` | `v3-12-迁移前检查` | `迁移前检查-ai-接口授权` | 已兼容 |
| 3.0 | `guide/upgrade-3.0.md` | `v3-19-连接与存储检查` | `连接与存储检查` | 已兼容 |
| 3.0 | `guide/upgrade-3.0.md` | `v3-13-可选启动方式` | `选择是否启动内置-ai` | 已兼容 |
| 3.0 | `guide/upgrade-3.0.md` | `v3-14-复核调用方` | `复核调用方` | 已兼容 |

**14 项待修，4 项保留。** 14 项均可打开原页，但找不到原 ID。第四列是建议落点，已核对目标存在。DX-03、21 对缺失项建立稳定别名。候选版本定位到当前发布说明时须标明来源，并提供[当时的变更记录](https://github.com/fsiaonma/elpis/blob/v3.0.0/CHANGELOG.md)，不让读者把正式版当成候选包。升级指南已有显式 `span`，保留原有行为。

### 未改名章节和拆分页

- 逐页清单第一列同时是地址基线。除上表外，原有 `路径 + ID` 默认原位保留。改标题时保留旧 ID 或设置别名。DX-03 开始前从本轮基线生成集合，逐项对比修改后页面。不要只在新版本内重新抓取链接。
- `guide/ai-maintenance.md` 的 `从库存例子开始` 保持实践入口。`变更前查影响` 保留最小步骤并指向 RepoMap 与 CLI 参考。`核对当前应用实际装配` 指向业务能力，`确认运行记录`、`排查助手说成功但没有结果` 指向 Observe，`核对实际访问和回答` 指向 Eval。`按-sdd-交付`、`可交给下一次会话的任务` 指向协作指南。
- `guide/benchmark-3.0.md` 根地址保留结论范围与历史入口。`业务判据`、`同一次干净环境记录` 和 `复现与持续验证` 关联 [V3-07](../release/v3-07.md) 和[原始结果](../release/v3-07-results.json)。`单轮开发实验--2026-12-29` 关联 [V3-15](../release/v3-15.md)。历史读者还可查[审查时原文](https://github.com/fsiaonma/elpis/blob/3055d193a6be54108af8dc3563ed7ae3915d5dc8/docs/guide/benchmark-3.0.md)。
- 动态首页另记 27 个 DOM ID。`fig-*` 12 张图保留原图解目标，`maintenance-title` 保留维护总览，库存、Schema 与 Agent 回放随实践迁移保留对应入口。画布和 8 个 `plogo-*` 属于渲染细节。旧模板的 `hero-term-content`、`harness-integration` 是历史首页元素，改版检查旧首页片段时分别引向开始使用和单包实践。首页 DOM 元素不计入标题数量。
- 历史站 `harness/index.html#/zh` 实测补成 `#/zh/after/conclusion`。中英文入口、缺省值与错误视图见[解析规则](../../../docs/harness/core.js)。按[独立演示清单](dx-02-pages.md#独立历史演示)验证。只保留静态演示。

## 站点复核方法和观测

| 范围 | 方法 | 结果 |
| --- | --- | --- |
| 输入与生成 | 递归列出 `docs/` 内 Markdown，追加根日志的虚拟路由。单独构建后用 `diff -qr` 比对整个站点。 | 46 个文件加 1 篇日志。构建前后无差异，导航、文档包、清单和两种宽度的路由集合相同。 |
| 线上一致性 | 匿名 Chrome 读取站点，比较 `window.DOCS_BUNDLE`。逐字节比对主站 HTML、JS、CSS、文档包，以及历史站 HTML、core.js、main.js、CSS、public.json。 | 9 份均为 HTTP 200，内容相同。仅这些文件做了在线字节比对。 |
| 渲染 | Playwright，1440 × 960 和 390 × 960。依次设置每条路由，等导航激活与正文出现，读取标题、ID、链接、页面滚动宽度及浏览器错误。 | 47 × 2 次渲染通过，未见页面级横向溢出或脚本异常。两种宽度提取结果一致。 |
| 站内链接 | 从主内容区取带 `.md` 的 href，按所在目录、站内绝对地址或 hash 解码归一。核对页面与目标 ID。另查中英文 README 站点深链。 | 每个宽度 283 处，其中 3 处带章节。README 各 14 处。均有对应目标。历史独立页两个短链接单列。 |
| 章节定位 | 除动态首页外，对 `h1` 至 `h3` 按 [enhanceMarkdown](../../../docs/app.js) 的小写、去标点和重名序号规则建立清单。逐条切换 hash，临时记录 `scrollIntoView` 的目标 ID，核对激活页和 DOM。 | 当前 323 个标题全部定位。历史三份文档包分别有 241、297、297 个标题，未丢整页。与当前标题差集去重后 18 条，逐项实测见上表。检查目标调用，未测滚动动画结束时的像素偏移。 |
| 搜索 | 桌面用快捷键唤起搜索，输入 10 组词，逐个检查结果列表。站内最多展示 12 条。 | `Capability` 12，首项为 3.0 新能力。“业务能力”2，“如何与 AI”0，“快速开始”3，`Quick Start` 0。`Resume Studio` 和 `AI Radar` 各 1，均为工程基准。`stock.read` 8，`Agent` 12，`RepoMap` 10。 |
| 历史演示 | 在独立页面依次切换语言、版本、步骤。核对语言、面板版本和步骤属性及非空内容。 | 2 × 5 × 7 共 70 个视图通过。另有本地演示测试覆盖无效地址等状态。 |

### 改站时必须一起复查的地方

1. [构建](../../../docs/build.mjs)将日志中的 `./docs/` 链接转为 hash。站点原文里有 33 个 Markdown 文件共 146 处 `](#…md` 形式的站内链接，依赖路由器。脱离站点读取时不能据此认定跨文件跳转有效。DX-21 另测 GitHub、无脚本、资源失败和直接阅读。当前 [HTML](../../../docs/index.html) 的正文容器依赖 JS 和外部 Markdown 解析器。
2. [包清单](../../../package.json)含根日志及 `ai-maintenance`、`benchmark-3.0`、`upgrade-2.2`、`upgrade-3.0` 四篇指南，还包括站标和库存样例。DX-22 复查未来打包输入与相对链接。不要把 SDD 放进发布包来解决跳转。DX-19 复核双语 README，保留 [AGENTS.md](../../../AGENTS.md) 的接手入口。
3. [既有文档测试](../../../test/release/docs.test.js)约束导航顺序、Core 等直达链接、`stock.read` 复验和工程报告中的数值。迁移研究资料时把原始结果断言留在研究材料旁，另测官网入口、历史可追溯性和默认路径隔离，不能直接删除相关验证。[历史演示测试](../../../examples/harness-integration/ui-test/harness-demo.test.mjs)继续单独运行。

## 仓库验收

核对锁文件与 767 项已安装依赖，版本一致，必需项齐全。使用现有安装，构建后运行以下检查。`$site` 指新建的仓库外临时目录。

```sh
npm ls --depth=0
npm run build
cp -R docs package.json CHANGELOG.md "$site/"
(cd "$site" && npm run docs:build)
diff -qr docs "$site/docs"
_ENV=local node_modules/.bin/mocha test/release/docs.test.js
node --test examples/harness-integration/ui-test/harness-demo.test.mjs
npm test
npm run lint
git diff --check
```

- 构建与 Lint 通过。官网专项 13 项通过，已包含在全量 406 项内。独立历史演示 21 项通过，无失败或跳过。全量测试保留既有 `i18n-messages.js` 模块类型提示。
- 核对逐页表的原址、唯一动作、原文、承接任务和目标。检查 12 个图解 ID、文件、关联页面，以及路由与标题差集。临时删除一行、重复一行、换成不存在的目标，检查均能检出。另查 Part 6 内部链接、28 个任务和状态，确认本轮修改仅限 Part 6。
- 上一轮首次试用的 500 和 445 在本轮核对了源码与文档，尚未在新应用重复运行。公开包空目录安装与失败对照属于 DX-07、08。没有执行全部教程、旧项目、数据库、Docker 或付费模型，没有逐个验证站外项目、离线模式、英文完整流程或真实用户理解程度。这些结果不能用文档测试推断。
