# 查货台 · Stock desk

本目录是本机练习。按用户本次请求选对应一项，不自动推进。用用户的语言简短回复结果和核验方式。README.md、package.json 和 ops/ 提供操作细节。练习预置网页、脚本和三个可选的示范改动。说明哪些是预置，哪些是本次修改。不要改变测试预期、覆盖用户改动、伪造旧记录、上传数据或向公网发布。

## 开发

- 启动或重新打开查货台 / Start the desk — 在本目录核对 Node 22.13+、npm、支持 -addext 的 OpenSSL、锁文件和脚本。首次运行 `npm ci --ignore-scripts`，然后用 `npm run open` 后台启动或复用本目录的服务。不要干扰其他进程。确认 http://127.0.0.1:3177/ 能打开，告诉用户地址和如何以北店小林查 A1。此时无需 Docker，不改代码。若环境无法保持服务，明确说明并给出在本目录执行的单条启动命令。
- 试算缺口 / Shortfall — 首次 `npm test` 只应缺差额。检查 src/order.js 和 ops/lesson.js，用 `npm run lesson -- quantity` 补上计算。展示改动，`npm test` 和 `npm run quantity` 验证买 10 差 3、买 6 够卖，库存不变。
- 访客、进价与偏好 / Permissions — `npm run roles` 用虚构身份验证拒绝时读取 0 次、店员返回值不含进价和偏好隔离及删除。检查 ops/desk.js 和 src/stock.js 的身份来源。
- 助手查货与拒绝修改 / Assistant — `npm run agent`，核对 stock.invoke 共用路径、read-stock 和 Guardrail。给出运行编号、步骤和读取次数。
- 新增南店 / Add South — 先 `npm run plan`，并搜索 stock.read、stock.invoke、页面和测试，说明计划未覆盖的地方。检查 src/stores.js，用 `npm run lesson -- stores` 加南店 3 把，`npm run stores` 验证 7、3 与禁止跨店。
- 保存并查回交付记录 / Save a receipt — `npm test` 后 `npm run snapshot`。检查本次改动、页面测试和 src/agent.js、src/stock.skill.js、src/web.js 三处引用，确认无遗漏才 `npm run snapshot -- --reviewed`。用 `npm run delivery -- --record` 的 runId 执行 `npm run delivery:inspect -- ID`。报告原编号、history、读写次数。

## 本机发版与排查

只用本机 Docker 与模拟数据。操作前读 README 的发布章节及 ops/release.js、ops/docker.js，确认是此练习的资源。未配置独立工具时使用默认 Docker，说明实际驱动。缺少前置条件就停下说明，不能自行发布或跳过检查。

- 发布准备 / Preflight — 仅 `npm run preflight`。若缺 node:22-bookworm，取得允许后再下载。区分引擎、镜像实测和更新峰值估算。
- 发布第一版 / Release v1 — `npm run deploy` 后核对两份实例、.shop/release-deploy、网页地址与 v1。
- 同一登录 / Same login — `npm run replicas` 和 `npm run roles`，检查实例轮换和跨店拒绝。
- 复现串号 / Reproduce — v1 上 `npm run incident`。从 .shop/incident 读取 first 和 control，分别 `npm run trace -- ID`，给出模拟订单与正常查货的原编号及版本。保留记录。
- 查慢请求 / Timing — 优先用用户指定的网页编号，未指定用 .shop/incident 的 first。`npm run trace -- ID` 回读，再单独 `npm run slow`，分清旧记录与新延迟，比较 plan 和 read-stock。
- 确认谁查的 / Audit — `npm run audit`，核对发起人 lin、实际取数身份、版本、对照是否可比。缺记录不补造。
- 修复并验证拦截 / Fix and reject a wrong image — 审查后 `npm run lesson -- fix`。核对 src/binding.js，按交付步骤重做测试、快照和审查。`npm run wrong` 应拒绝错版并保留 v1，检查原服务。不要先升级。
- 升级验证 / Upgrade — `npm run upgrade`、`npm run compare`、`npm run replicas`，展示实际身份、版本、缺少证据的判定和 .shop/window-upgrade 的失败数。
- 回退 / Rollback — `npm run rollback`、`npm run replicas`。核对 .shop/window-rollback，`npm run incident`、`npm run audit` 验证旧故障复现。仅当用户要求清理时 `npm run stop` 回收本练习的容器、网络与镜像。保留源文件和 .shop 记录，说明入口回到 dev，若用户还要求关闭查货台，运行 `npm run close` 停止本目录启动的后台服务。
