# 官网教程验收

[规格](spec.md) · [方案](plan.md) · [Part 7](../tasks.md)

2027-01-01，北京时间。基线为主仓 `main@604bc0d`。保留已有的官网域名脚本与验收文件。只修改官网、对应测试和开发记录。

- [x] 补入口、内容和交互回归并确认旧首页缺口。
- [x] 实现五金店连续教程与双语入口，复验模板、权限及错误回答。
- [x] 浏览器和域名临时构建复验。

## 实现与验证

- 运行 `npm run build`，使用已安装且与锁文件版本相符的依赖。初次执行 `node_modules/.bin/mocha test/release/website.test.js --grep 五金店` 在原主导航没有教程入口处失败。
- 首页主按钮与全站主导航可达 `#how-to`。在 [shop.mjs](../../../docs/site/shop.mjs) 编辑双语内容。九步共用一个 shop 项目，复制店主需求和可展开的技术说明。每步提供预期、求助方式和相关指南。开发者快速开始移到首屏上方，模板入口留在起步区。
- `npm run docs:build` 重建，二次生成摘要相同。首版提示词带固定发行号触发产品入口测试，改为安装并锁定正式包。后续英文手册说明未标明完整包名，R08 在全量运行中失败，补全包名。最终 `node_modules/.bin/mocha test/delivery/identity.test.js test/release/website.test.js test/release/coding-agent.test.js` 30/30，`npm run lint`、Node 语法与 `git diff --check` 通过。
- 本机 Chrome 分轮运行 `node scripts/website/{harness,home,mobile,prompt,gallery,routes}.cjs` 对应的各个脚本。中文、英文各在 1440、390、320 宽度检查九步复制、剪贴板拒绝时的选中、历史与刷新。无脚本可逐项阅读。原站 104 组布局、48 次示例打开、57 个中文路由、16 篇英文指南及 70 个历史视图通过。另对本机 HTTP 地址实测中英文教程跳转、第五步手册提示、切换语言、查看指南、返回和重看。
- 在隔离的 `build.XXXXXX` 目录复制当前 docs、package.json 和 CHANGELOG.md，运行 `node scripts/elpis-site/domain.cjs <临时目录> <HEAD>`，按构建白名单提取静态文件。`SITE_PUBLIC=<静态目录> node --test scripts/elpis-site/domain.test.cjs` 9/9。这里只验证域名转换和静态文件，HEAD 是基线，未从提交发布新制品。
- 全量 `npm test` 首次在受限环境遭遇 HTTP 监听 `EPERM` 和连带失败，改在允许本机监听的环境复验。修正上述英文包名缺口后，最终 637/637 通过。

## 首版抽查（九步试走前）

- 临时空目录，Node 22.22.0、npm 10.9.4。受限环境请求 npm 时 DNS 失败，离线安装时缓存不全，使用获准网络重试。执行 `npm init -y`、`npm install --save-exact @fsiaonma/elpis@3.1.0 --ignore-scripts`。锁中 integrity 与正式版记录一致。`node node_modules/@fsiaonma/elpis/starter/start.cjs agent shop` 先预览，再加 `--write`，进入 shop 后 `npm install --ignore-scripts`、`npm test` 通过。模拟运行拒绝 0 次读取，允许 1 次，A1 返回 7。执行记录与 Trace 的 runId 相同，模拟错误及修复得到 `answer-mismatch -> passed (fixed)`。
- 在临时项目另写最小网页，用本机模拟解析和测试身份调用 `stock.read`。无头 Chrome 提问 A1 得 7、A2 查不到、自称老板不返回进价。访客提问和直接调用均拒绝，读取 0 次。这是为检查教程所做的局部试验，模板只提供离线检查。独立运行 [Sandbox 指南](../../../docs/ai/sandbox.md) 的 `node deny.cjs` 得到 `SANDBOX_FORBIDDEN`。`./node_modules/.bin/elpis delivery stock.read --plan` 返回只读计划，验收状态为 `not-run`。
- 未执行真实模型调用、Docker 成功路径和部署。手册与偏好、分店、生产构建仍需在用户生成的项目中实测。没有非作者独立完成九步的记录，未改变 OP-08～10 结论。未推送、发布或改备案。

## 店主试走

- [x] 从原站复制九条消息，在空目录试做并记录卡点。见[逐步结果](walkthrough.md)。
- [x] 先复现缺口，再调整双语提示、店主操作、求助和部署边界。
- [x] 重跑关键路径、网站回归和框架测试。

### 试走后的复验

- 本轮 `npm run build` 后开展试走。先给 `test/release/website.test.js` 加回归，原教程在缺少同一对话指引处失败。补部署后续说明的独立性检查也先在缺口处失败。修改双语内容后 `npm run docs:build`，再次生成内容一致。首页与计入预算的资源共 510725 字节。
- `node_modules/.bin/mocha test/delivery/identity.test.js test/release/website.test.js test/release/coding-agent.test.js` 31/31。允许本地监听后 `npm test` 638/638，`npm run lint`、Node 语法、`git diff --check` 通过。前述隔离域名验证再跑 9/9。无线上改动。
- Chrome 运行 `node scripts/website/harness.cjs`、`home.cjs`、`mobile.cjs`、`prompt.cjs` 对应脚本，覆盖中英文 9 步、求助和示例回答的实际复制文本、剪贴板被拒时的手动复制、导航历史、无脚本和 104 组布局。另从本机 HTTP 首页逐步读取新版教程，在打包版复测店主问法、身份、手册和偏好，查验已有沙箱回执与版本。未再次试算。

## 官网发布

按店主试走后的发布授权，将教程、站点生成文件、回归和记录推送到 main。由现有 Deploy docs 发布 GitHub Pages，由 Elpis site image 构建并核验候选镜像。按同一提交的两个 Actions 运行结果和线上中英文教程核对。独立域名相关工作、备案、npm、练习应用及本机试走产物均不在本次发布范围。
