# 两家店的查货台 · Stock desk lab

[中文 15 步](https://fsiaonma.github.io/elpis/tutorial/) · [English walkthrough](https://fsiaonma.github.io/elpis/en/tutorial/)

一笔模拟订单买 10 把 A1。北店小林查到 7 把，南店小南查到 3 把。v1 只有“模拟订单”入口故意把小林的查询交给北店小吴。不要使用真实顾客、订单、库存、密钥或公网服务器。页面、脚本和内容属于练习工程。库存服务、Agent 运行时、Guardrail、Trace、Eval 和交付检查使用公开的 Elpis 3.1.0。模型在本机按固定规则回复。

The training order deliberately reproduces an identity error in v1. Use mock data on localhost only. The page and release scripts are lesson code. The model is simulated. Elpis runs real skills, guardrails, traces, evaluations and delivery checks.

## 准备与运行 · Setup

[下载练习包](https://fsiaonma.github.io/elpis/site/shop.zip)，解压后用 Codex 打开含有 AGENTS.md 的 shop 文件夹，说「帮我启动查货台，给我网址。」后续沿用同一目录。AGENTS.md 提供每步操作指引，按需执行。只跟做无需克隆仓库。

[Download the lab](https://fsiaonma.github.io/elpis/site/shop.zip), unzip it and open the shop folder containing AGENTS.md in Codex. Say “Start the stock desk and give me the link.” Stay in this folder for the following lessons.

准备 Node 22.13+、npm、支持 `-addext` 的 OpenSSL 和空闲端口 3177、3178。首次安装需要访问 npm。第 7 步起需要本机 Unix socket 的 Docker Linux 容器环境和 `node:22-bookworm` 镜像。实测 macOS、Node 22 和 Docker Desktop 的 Linux 引擎。

手动启动时，在解压出的 shop 目录执行以下命令。Manual start from inside the extracted shop folder:

```sh
npm ci --ignore-scripts
npm run open
```

后台服务可用 `npm run close` 关闭。若系统不允许后台运行，可用 `npm start` 并保留该终端。用浏览器打开 [查货台](http://127.0.0.1:3177/)，选择北店小林，点切换身份，查 A1 与 A2。测试客户端经本地 HTTPS 3178 访问同一个入口，仅信任本次启动生成的临时证书。Keep the desk running. Use `npm run close` to close the background desk after cleanup. Switching the user is a demonstration, not authentication.

## 改代码与查交付记录 · Develop and inspect

1. 初始 `npm test` 应只有购买数量测试失败。读 `ops/lesson.js`，确认差额、门店、修复每次只改一处。执行 `npm run lesson -- quantity`，再 `npm test`、`npm run quantity`。The quantity test starts red on purpose.
2. 执行 `npm run roles` 和 `npm run agent`。只用虚构偏好，角色测试会保存再删除小林偏好。用 `npm run trace -- ID` 查看网页助手编号，ID 替换成页面显示的查询编号。
3. 在同一目录换一个 Codex 对话。跑 `npm run plan`，全局复查 stock.read、stock.invoke 和测试。执行 `npm run lesson -- stores` 和 `npm run stores`。
4. 执行 `npm test`、`npm run snapshot`。核对 src 中的业务修改、三个引用、页面和测试。通过后运行 `npm run snapshot -- --reviewed`。严格扫描不允许动态或未解析引用。`npm run delivery -- --record` 末行给出独立的交付检查号。用 `npm run delivery:inspect -- ID` 回读同一份摘要。查看 `history=true` 和读 1 写 0。与网页编号分开。Review changes before recording a snapshot. Never substitute a rerun for a missing receipt.

## 本机实际发布 · Local release

默认原生 Docker，不需要安装其他 Elpis 工程。构建使用本地开发目录中通过锁文件安装的纯 JS 运行路径，只复制依赖、声明、业务源码和启动入口。镜像不带 .shop 和 .elpis，构建阶段断网。仅用于本课。命令会建立两张带标记的隔离网络，使用临时容器和本地镜像。每份限 1 CPU 和 256 MiB 内存。更新峰值约三份，另计打包和运行开销。执行前先读 ops/docker.js 和 ops/release.js。

1. `npm run preflight`。缺镜像时按需先下载 `docker pull node:22-bookworm`。报告只检查引擎和镜像，不代表容量保证。
2. `npm run deploy`。在原地址查两次，看 v1 的 a 和 b。`npm run replicas`、`npm run roles` 验证登录和跨店拒绝。
3. `npm run incident` 保存正常请求与模拟订单的编号。`npm run trace -- ID` 查看 .shop/incident 中的 first 或自己网页上的编号。`npm run slow` 单独制造模型规划延迟。`npm run audit` 对照 lin 和 wu，同版本结果为 incomparable。
4. `npm run lesson -- fix`。复核 src/binding.js 的身份与版本。`npm test`、`npm run snapshot`，审查后 `npm run snapshot -- --reviewed`。`npm run wrong` 验证错误镜像仍被拦住。仅该实验期望 version-mismatch。
5. `npm run upgrade`、`npm run compare`、`npm run replicas`。应看到 v2、scope-mismatch、passed、缺记录 incomparable。修复对照使用事先给定的标准与模拟审核，不能代替真实业务审批。
6. `npm run rollback`、`npm run replicas`，再跑 `npm run incident`、`npm run audit`。回到 v1 后训练故障也回来。源文件仍是修好的版本。`.shop/window-动作` 保留同一登录的连续 HTTPS 查货记录，failed 应为 0。成功采样不保证任何负载下都不中断。
7. `npm run stop` 只回收本课容器、网络与镜像，留下本机记录，入口回到 dev。用 `npm run close` 关闭后台入口。若使用前台启动，在启动终端按 Ctrl+C。若中途失败，先查 .shop 的记录。保留入口或在同一目录重启它，再用 npm run stop 收尾。重启入口须重新登录。重新从 v1 练习请复制全新的目录。

The public path uses local Docker. Keep the desk running and follow the steps in order. A version mismatch should leave v1 running. Examine the authenticated samples in .shop/window-upgrade and .shop/window-rollback. Run npm run stop before closing the desk. Restarting the desk loses its live sessions. No public host, real accounts, production TLS, database backups or availability guarantees are included.

### 可选独立工具 · Optional local tools

只有已取得可信独立发行物时才配置。在第二个终端发版前，把 SHOP_INFRA 设为 Infra 0.15.0 的 dist/cli.js 绝对路径，把 SHOP_DEPLOY 设为 Deploy 0.16.0 的 dist/cli.cjs 绝对路径。全程保持同一驱动。前者只做本机 Docker 版本检查。后者按每个副本的独立状态执行 docker-local 计划、限定到本机镜像和目标的摘要授权、发布、验证与按操作号回退。入口摘流、等待在途请求和业务测试由本课完成。这两个程序不随 npm 框架安装。未提供时使用相同练习里的原生 Docker 路径，不得报告成独立工具的执行结果。

## Decision

成本只留在服务端。身份来自入口会话。授权失败前后零读取。页面上的正常查货与 Agent 复用 stock.read。普通路径的输出数量必须和已知业务预期一致。模拟订单只用于排查。`.shop` 包含临时证书和本机 Trace，勿分享或提交。入口本身只有一份。将来部署真实业务前还要做登录、持久会话与数据、日志权限和保留期限、路由、可信 HTTPS、备份及恢复验证。
