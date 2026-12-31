# APP-20 · 应用生态线上验收

2026-12-29 · [任务板](tasks.md) · [发布和回退](deploy.md) · [中文案例](https://fsiaonma.github.io/elpis/harness-lab/) · [English](https://fsiaonma.github.io/elpis/en/harness-lab/)

## 版本与发布记录

逐仓对照 main 与候选提交，等待各自 PR 全部检查成功后按确切提交合并。8 个应用均通过公开访问检查后，再合并主站。9 个合并均保留原项目提交。表中每个部署对应同一行的合并提交。

| 仓库 | PR | 候选提交 | 检查 | 合并提交 | 部署 | 业务入口 |
| --- | --- | --- | --- | --- | --- | --- |
| elpis-radar | [#1](https://github.com/fsiaonma/elpis-radar/pull/1) | [9b28f58](https://github.com/fsiaonma/elpis-radar/commit/9b28f5842a8a1fd7b44712dab8ebfaf00bb4a5b2) | [1 项通过](https://github.com/fsiaonma/elpis-radar/actions/runs/52549077288) | [aeaa2af](https://github.com/fsiaonma/elpis-radar/commit/aeaa2af6cfe33e6577d54dd2af4e8bfe32850c58) | [成功](https://github.com/fsiaonma/elpis-radar/actions/runs/52549396772) | [radar.rank](https://fsiaonma.github.io/elpis-radar/business.html) |
| elpis-demo | [#1](https://github.com/fsiaonma/elpis-demo/pull/1) | [b4479e5](https://github.com/fsiaonma/elpis-demo/commit/b4479e54060baf5190de0546b67e415526178fa4) | [1 项通过](https://github.com/fsiaonma/elpis-demo/actions/runs/52549075009) | [6f6ad26](https://github.com/fsiaonma/elpis-demo/commit/6f6ad2697869476780afb28c4ad373136420fdb2) | [成功](https://github.com/fsiaonma/elpis-demo/actions/runs/52549390453) | [resume.owner](https://fsiaonma.github.io/elpis-demo/site/business.html) |
| elpis-fitroom | [#1](https://github.com/fsiaonma/elpis-fitroom/pull/1) | [6121b0a](https://github.com/fsiaonma/elpis-fitroom/commit/6121b0a068a5267b0ca7b86f938476855d4a61f0) | [1 项通过](https://github.com/fsiaonma/elpis-fitroom/actions/runs/52549077030) | [6699c13](https://github.com/fsiaonma/elpis-fitroom/commit/6699c1316a69208eb26845ede9a1d7fae68a175d) | [成功](https://github.com/fsiaonma/elpis-fitroom/actions/runs/52549397211) | [fitroom.evaluate](https://fsiaonma.github.io/elpis-fitroom/site/business.html) |
| elpis-wayplay | [#1](https://github.com/fsiaonma/elpis-wayplay/pull/1) | [d1f4fda](https://github.com/fsiaonma/elpis-wayplay/commit/d1f4fdabf10de001ca37109c41a224bde4fccc30) | [1 项通过](https://github.com/fsiaonma/elpis-wayplay/actions/runs/52549115693) | [51ff1a6](https://github.com/fsiaonma/elpis-wayplay/commit/51ff1a6dd46455e3cb67fd8196245a9c72eb8f25) | [成功](https://github.com/fsiaonma/elpis-wayplay/actions/runs/52549392657) | [trip.constraints](https://fsiaonma.github.io/elpis-wayplay/site/business.html) |
| elpis-careermap | [#1](https://github.com/fsiaonma/elpis-careermap/pull/1) | [c127ca5](https://github.com/fsiaonma/elpis-careermap/commit/c127ca5b829f2dcde1daa374ef94624c5aad1ba7) | [1 项通过](https://github.com/fsiaonma/elpis-careermap/actions/runs/52549118370) | [a031622](https://github.com/fsiaonma/elpis-careermap/commit/a03162203768e2c6bfa3e111487ae33fa88cceb9) | [成功](https://github.com/fsiaonma/elpis-careermap/actions/runs/52549419440) | [careermap.share](https://fsiaonma.github.io/elpis-careermap/site/business.html) |
| elpis-playlab | [#1](https://github.com/fsiaonma/elpis-playlab/pull/1) | [c8f55ae](https://github.com/fsiaonma/elpis-playlab/commit/c8f55ae7ce27e214298eb707b95691dff1b64ac5) | [1 项通过](https://github.com/fsiaonma/elpis-playlab/actions/runs/52549116317) | [eba4b78](https://github.com/fsiaonma/elpis-playlab/commit/eba4b78c2f9091facbfca9438abde4ffb31c08f2) | [成功](https://github.com/fsiaonma/elpis-playlab/actions/runs/52549420976) | [playlab.repair](https://fsiaonma.github.io/elpis-playlab/site/business.html) |
| elpis-rag | [#1](https://github.com/fsiaonma/elpis-rag/pull/1) | [494a3b4](https://github.com/fsiaonma/elpis-rag/commit/494a3b4c52c6ee2b65e8437d4b87acb1a3afc6fd) | [1 项通过](https://github.com/fsiaonma/elpis-rag/actions/runs/52549153571) | [ea1b617](https://github.com/fsiaonma/elpis-rag/commit/ea1b617fc8f2fc8a03e98d4848c6149c417954f4) | [成功](https://github.com/fsiaonma/elpis-rag/actions/runs/52549418970) | [rag.chunk](https://fsiaonma.github.io/elpis-rag/site/business.html) |
| elpis-lens | [#1](https://github.com/fsiaonma/elpis-lens/pull/1) | [1957b3b](https://github.com/fsiaonma/elpis-lens/commit/1957b3b7528bd5a88b0149837b9067017a128ce0) | [1 项通过](https://github.com/fsiaonma/elpis-lens/actions/runs/52549160232) | [33a0d30](https://github.com/fsiaonma/elpis-lens/commit/33a0d309f1bf4e7c3a3b3b3bbb5c8d847cd3fcab) | [成功](https://github.com/fsiaonma/elpis-lens/actions/runs/52550076340) | [lens.redact](https://fsiaonma.github.io/elpis-lens/site/business.html) |
| elpis | [#5](https://github.com/fsiaonma/elpis/pull/5) | [d6ba6bf](https://github.com/fsiaonma/elpis/commit/d6ba6bfd308602c48af29473f05a3a165654d9fd) | [2 项通过](https://github.com/fsiaonma/elpis/actions/runs/52549210752) | [0f1757b](https://github.com/fsiaonma/elpis/commit/0f1757b9d22584dd9ee1f699f18f95798dcfe70c) | [成功](https://github.com/fsiaonma/elpis/actions/runs/52550300511) | [Applications](https://fsiaonma.github.io/elpis/applications/) |

## 应用

- 8 个应用重新安装正式包、用真实业务函数检查规则、授权、Trace、Observe 和 Eval。离线固定模型和模拟审核仅用于回归。Lens CI 安装 Chromium 并运行页面测试。复跑方法见[验收步骤](rollback.md)。
- 通过匿名 GET 将 8 个业务页与本地文件逐字节比较，8/8 一致。对照 main 上声明、实现、规则和运行回放文件，32/32 一致。用 Chrome 逐站执行 `node sdd/part5-ai-engineering/apps/browser.cjs <应用短名> --live`，从首页进入业务示例，核对四种宽度和原演示入口，8/8 通过。URL 参数见[清单](apps.json)。
- Radar 本次 push 使用 [static-only]。Actions 确认离线重建成功、普通采集和两次存档写入均跳过。没有改动原调度。RAG 检查 dist-demo，Demo 使用现有 main 的 docs 来源。未将业务后端、密钥、用户工作区或测试归档部署到 Pages。
- Demo 后端如需部署，应配置新的随机 DEMO_JWT_SECRET、停用原签名密钥并重新登录，按需配置 DEMO_ADMIN_IDS。Demo 的模型加载与 RAG 的分块适配仍使用包内路径，后续升级需复核。

## 主站

- `node sdd/part5-ai-engineering/website/verify-live.cjs` 原 29 个地址内容一致。中英文 harness-lab/ 另外逐字节对比通过，合计 31/31。公开访问无需凭据。
- Chrome 159.0.8154.113 运行 scripts/website 中的 gallery、harness、home、mobile、routes 并传入 --live。双语 16 项业务详情支持键盘操作，48 个链接控件可见。30 组无脚本 Harness 案例、40 组窄屏与桌面布局、静态指南中文 17 篇和英文 14 章、两个宽度的首页星空、搜索、历史导航和动效降级检查通过。
- 1440 和 390 两种宽度各检查 56 篇文档、771 个链接、401 个锚点。旧版 70 个视图通过。附加 2.2 中英文深链检查首次在样例加载中就读取文字，改为等候正确版本的比较面板。重新执行 `node sdd/part5-ai-engineering/apps/legacy.cjs` 和带 `--live` 的版本，均通过。
- 手机宽度使用 Chrome 模拟。未做其他浏览器、真实模型、真实账号、业务后端、Docker 实机及生产数据迁移验收。此次没有 npm 发布。

## 工作区

8 个应用各使用独立工作树。比对原目录分支、HEAD、索引与工作区差异、未跟踪文件内容、依赖清单和安装版本摘要，8/8 与 APP-01 一致。原目录仍保留旧分支和本地工作，已发布代码可从表中合并提交获取。旧 Harness 五仓只读，未处理小程序或 DX-26、DX-27。
