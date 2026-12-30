# Part 5 · CA · 工程复验与版本建议

[任务板](tasks.md) · [验收边界](spec.md) · [基线](baseline.md) · [开发入口](../../../DEVELOPMENT.md)

## 当前结论

[CA-08 修复后复验](ca08.md)通过。两组候选在切换为执行摘要后，都能按运行 ID 回读简历分派记录，接手应用保留推荐与原业务。3.1.0 任务板已完成，源码及文档可交付。npm 发布另行决定。

## 历史记录 · 独立会话补验

[独立开发记录](trials.md)覆盖自然发现和四组固定条件，17 次正常结束，1 次中断。候选应用的员工管理、增量推荐与面试排错已有独立证据。简历应用的 Trace 未能按 runId 回读，CA-08 未通过。继续保留 3.0.0，暂缓发布。下方为补验前的工程基线，独立开发结论以[最新任务板](tasks.md)为准。

## 第一轮工程结论

在 `3.1.0` 分支本地验证。起点 2a66cb4，期间合入的首页标语空格调整 22f26f6 原样保留。**建议保留开发入口、可选 Skill 和两种起步模板，暂缓正式发布。** 需要真实独立会话的结果才可判断首次开发成功率与节省的成本。既有 3.0.0 能跑下面四个参照场景，不能把这些运行时能力算作候选新增收益。

| 隔离环境 | A 员工管理 | B 简历分析 | C 推荐 | D 排错 |
| --- | --- | --- | --- | --- |
| 2.2.0 正式包 | 通过，观察到 AI 扫描 | 未测 | 未测 | 未测 |
| 3.0.0 正式包 | 通过 | 通过 | 通过 | 三类均检出并恢复 |
| 本地候选 | 通过，关闭 AI 扫描 | 通过，另测三种破坏 | 通过 | 三类均检出并恢复 |
| 同一候选放入开发 Skill | 通过 | 通过 | 通过 | 三类均检出并恢复 |

表内是同一批参照代码的**运行复验**。测试程序为各组创建相同的项目骨架。2.2.0 缺少此套 B、C、D 样本使用的 Core 或业务验收接口，未另写适配，不计业务失败。A 的 2.2 扫描结果经修订日志采集后确认，原始脚本只看末尾 1800 字符会漏报。Skill 组只检查应用与开发文件共存，不能据此判断模型是否选用了 Skill。

[独立会话设计](baseline.md)中两条自然输入和四组各四个任务均未获得独立开发交付，未测 18 次。当前会话已读源码及验收答案。未发起新的外部模型任务。独立成功率、协助率、首次中断、越权率、跨会话连续交付率、开发时长、Token、工具调用和人工维护时间均未知。保留 DX-26、DX-27 原状态。

## 如何复跑

在主仓库核对锁文件和脚本，使用 Node 22.22.0、npm 10.9.4、macOS arm64、Chrome 159.0.8154.113。浏览器与归档复验需要本地回环端口、Chrome 和完整的 npm 缓存。下列 `candidate`、`stable`、`legacy` 分别指向已审查的本地候选、正式 3.0.0 和正式 2.2.0 的绝对 tgz 路径。归档应分目录保存以免同名覆盖。仅使用可信文件，业务和测试脚本会执行归档内的代码。

```sh
npm run build
node dist/cli.js --help
node_modules/.bin/mocha test/release/coding-agent.test.js test/release/quick-start.test.js
npm test
npm run lint
node dist/cli.js capability snapshot --check
npm run docs:build
node scripts/website/prompt.cjs
node scripts/website/home.cjs
node scripts/website/mobile.cjs
node scripts/website/routes.cjs
node sdd/part5-ai-engineering/coding-agent/discovery.cjs
npm run verify:content -- "$candidate"
node sdd/part5-ai-engineering/coding-agent/starters.cjs "$candidate"
npm run verify:coding-agent -- "$legacy" staff legacy
npm run verify:coding-agent -- "$stable"
npm run verify:coding-agent -- "$candidate"
npm run verify:coding-agent -- "$candidate" all skill
npm run verify:release -- "$candidate"
node sdd/part5-ai-engineering/coding-agent/rollback.cjs "$stable" "$candidate"
```

- `npm pack --pack-destination <新目录>` 从当前清单产生本地归档。此次使用的正式 3.0.0 完整性与[发布记录](../release/v3-23-npm-results.json)一致。候选仍标记 3.0.0，SHA-512 为 `sha512-wQxBJtbxb/fDDVroSWTl9N+FMqUFt/bMtMWugUY3Rf/+/F/su5Atx/nnL8LhIBILvvU/4//0jOpfRFsxtGu9bg==`。不能用版本号区分二者。未改包版本、依赖、锁文件、运行时或 CLI 协议。
- 先按[开发指南](../../../DEVELOPMENT.md)从归档生成 web 和 agent 两个子目录，核对依赖指向同一候选归档，用 npm install --package-lock-only、npm ci 和 npm test 复验。Web 在生产模式 1366 和 390 宽度分别用[原有浏览器检查](../../../scripts/quick-start/browser.js)验证初始问候、改名、特殊字符、去签名、恢复、直接请求拒绝和进程回收。Agent 观察到 `answer-mismatch → passed`。
- 可设 `CODEX_BIN` 指向可用的 Codex CLI。开发 Skill 通过 quick_validate.py。本地 [discovery.cjs](discovery.cjs) 使用临时 HOME 和 CODEX_HOME，依次核实未安装、旧描述、升级、移除。临时目录不能创建 CLI 路径别名的警告未影响检查。debug prompt-input 在空目录没有项目指令，放入 Skill 后能看到名称，生成的应用中能看到 hello.read，移走 AGENTS.md 后消失。显式使用 $elpis-dev 和普通输入都未在此调试输出中观察到完整正文。未据此认定模型已调用。
- [业务验收程序](lab/verify.cjs)在仓库外新建独立应用，核对锁内完整性、重装、运行测试、编译 TS 和生产页面。按场景生成[应用源码](lab/project.cjs)。仅支持本机合成数据，进程内保存，单招聘组。随机 Cookie 供测试模拟可信会话。简历仅支持约定格式的文本，按技能规则匹配，固定模型处理两类提问。未覆盖真实招聘数据、生产身份、长期持久化、外部模型质量和 Docker 实机。
- A 的浏览器验收含缺页 500、无签名 445、无权限 40301、不能删除非空部门。B 通过独立子进程通道读取绑定和保存状态。对候选附加三次破坏，错误回答、错读第一份简历、移走 Skill 均被同一业务断言拒绝。C 在新副本重装，只复制业务输入和锁，先确认两个直接调用者，新增第三个后旧快照 stale。复核后严格 matched，完整 B 再验通过，拒绝后零新增读取。D 在独立 Job 的实际读取位置登记对象，依次得到 target-mismatch、result-mismatch、answer-mismatch，修复后 passed。移除执行证据均为 incomparable。
- 构建、Lint、快照及全量 476 项通过。官网首次新增断言先失败，更新后通过。中英文首页 1440、390、320 宽度含无脚本共 12 组，复制与回退通过。另查 92 个响应式布局、三宽度各 56 页和 70 个历史视图。未上线。旧依赖弃用提示与 Vite 大分块提示保留。
- 归档内容比对、公开入口、旧类型和独立安装回归通过。`verify:release` 复核 2.2.0 升级后同线程续写及原锁恢复。[rollback.cjs](rollback.cjs) 在同一应用保留原始清单与锁，正式 3.0.0 → 候选 → 还原清单和锁后 npm ci，三轮库存业务均通过，最后确认候选模板消失。试用项目还需单独恢复其源码和配置，保留业务存储备份。无远端变更。
