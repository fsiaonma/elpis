# APP-20 · 公开复验步骤

主仓 CI 增加两组无脚本交互测试和 APP 独立脚本测试。各应用 PR 使用只读权限从 npm 安装并验证锁、构建、业务和站点，不加载主仓。在主仓可用 `node sdd/part5-ai-engineering/apps/check-ci.cjs <应用短名> <已审查的应用绝对路径>` 检查一份应用工作流。应用清单见 [apps.json](apps.json)。

1. 比对 main 与开发基线。只提交已核对文件，逐仓使用新分支和 PR。主仓包含 Part 7 的既有验收记录。保持原工作树、分支、未跟踪内容和暂存区不变。
2. 等待每个 PR 对应提交的全部检查通过，核对合并目标、提交和冲突。禁止强推或绕过失败的检查。先合并应用，主站最后切换。Radar 合并消息带 `[static-only]`，构建只读取已存档数据。定时任务继续使用原流程。其他应用保留既有静态部署方式。
3. 核对每个版本的部署。主仓运行 `node sdd/part5-ai-engineering/website/verify-live.cjs`，并用 `--live` 运行 scripts/website 下的 home、mobile、routes、gallery 和 harness。主仓用 `node sdd/part5-ai-engineering/apps/browser.cjs radar --live` 逐一替换应用名，以匿名 Chrome 检查首页、示例、原有静态体验和移动布局。浏览器仅放行本站 GET。
4. 出错时隔离具体仓库和阶段，核对工作流记录以及公开文件。回退按[独立回退步骤](rollback.md)执行，禁止覆盖其他提交。静态发布不包含 npm、生产业务服务、数据库写入或真实模型评测。
