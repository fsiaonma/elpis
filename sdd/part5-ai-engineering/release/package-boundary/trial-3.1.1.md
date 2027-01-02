# 报修应用的两次空目录实测

本页记录 2027-01-02 的两轮实测。下文先保留本地候选和直接对话的对照，再记录从公开 npm 安装的独立复验。

## 首轮本地候选

每组各一次，不能据此推断效率、成本或长期采用。未用公网云主机，未通过 npm 公开安装验收。

## 怎么做的

用 Chrome 逐一点击中文教程的复制按钮。两个空目录各运行 11 次 Codex，按步骤传入可见文本，第 4 步另开新对话。没有预建项目、业务代码或附加操作说明。模拟账号与工单均为测试数据。第 7 步按教程准备 SSH 配置，在两个独立 Linux 容器中模拟服务器，分别核对 SSH 指纹。网页服务仅绑定回环地址，通过隧道验收。

直接聊天组发普通提示。候选组的第 1 步因 npm 登录失败，将「用 npm 的 @fsiaonma/elpis@3.1.1 做后端。」换成「用上一级的 fsiaonma-elpis-3.1.1.tgz 做后端。」。其余提示与官网草稿复制结果逐字一致。安装包见[归档信息](../v3-1-1.json)。两组只用本项目生成的 ops.sh 部署，未使用 Elpis Infra 或 Deploy。容器重建恢复、DNS、防火墙及公网访问未验证。

## 过程

| 步骤 | 直接聊 | 使用 Elpis |
| --- | --- | --- |
| 1–2 | Python 和 SQLite，按登录人和单号查询 | serverStart 和 SQLite，同样要写归属规则。本人 200，跨户 404，未登录 401 |
| 3 | README 和 verify.py | repair.read 四项文件引用为 present，验收仍为 not-run。另跑 verify:repair.read |
| 4 | 新对话查文档和代码后完成导出 | 新对话运行 elpis delivery repair.read --plan。五个入口和建议测试可查，impact 为 absent，仍读源码。两组 CSV 均隔离 |
| 5–6 | lookup-test.jsonl 和查询代码可解释 404 | 按运行编号查回原 Trace。repair-status 返回 SKILL_ERROR，后续观察和回答无工单内容。无法仅凭 Trace 判断数据库读取次数 |
| 7–8 | SSH 发布 v1，端口 8311，单号 BX5C46612E961C | SSH 发布 v1，端口 3211，单号 BX38286B26926C。助手页面返回的两个 runId 在服务器都有匹配的 JSON |
| 9–10 | 原始请求 f9ba3a2352c02731e84dec4c47f06858 对应 v2.log 中的一次故障 | d33f9f26-ecaa-4d6d-9d06-31f2960340ee 对应 shared/logs/server.log 的 LAB_LOOKUP_ONCE。核对进程目录和 v2 的 RepairController.lookup 第 103 行 |
| 11 | 切回 releases/v1，代码摘要未变，数据库和原单保留 | 切回 releases/v1/app，应用文件与 SQLite 摘要恢复核对一致。浏览器再查本人 200、跨户 404，CSV 与助手复验通过 |

两次故障都是查到记录后主动返回一次 503。再查已是 200，进程仍跑 v2。两组部署脚本最初都缺少 rollback，Codex 在第 11 步补上后执行。回退只切换程序，数据库没有还原到旧快照。复验后停掉两个测试容器。

## 公开 npm 复验

Chrome 验证登录和本次发布，npm 返回 202。北京时间 19:10 元数据出现 3.1.1，公开归档最初仍返回 404。19:14 以独立缓存和匿名配置下载，核对 latest、dist.integrity 及文件字节，均与候选一致。干净源码副本中 `npm run docs:build`、`npm run build`、`npm test`（643 项）、`npm run lint`、重新打包比对及 `npm run verify:quick-start` 通过。

新目录没有源码、模板、锁文件或项目指令。从中文官网草稿点击复制按钮，核对剪贴板内容后按顺序输入 Codex。第 4 步新开对话。每一步保留原始输入，前六步另存阶段副本用于独立复查。测试只使用虚构数据。

| 步骤 | 复验发现 |
| --- | --- |
| 1 | package-lock.json 指向官方 3.1.1，摘要相同。首轮对话退出后 3110 端口已关闭。按 Codex 给的 npm start 重启阶段副本，原工单 BX84C2A05EA4D33F4A 仍返回 200、待受理。教程补充重启提示。 |
| 2 | 两个浏览器会话各自建单。本人查询和刷新 200，双向跨户均 404，响应无对方详情。 |
| 3 | 引用核对四项 present，acceptance 为 not-run。Codex 的命令仍未退出便报告通过。独立副本中跑 npm run verify:repair.read 得到 PASS 和退出码 0。 |
| 4 | 新对话在编辑前先执行 elpis delivery repair.read --plan，两条路由和页面入口可见，impact 为 absent。添加了 repair.export。浏览器下载两份 CSV，逐一核对只有本人单号。 |
| 5–6 | 本次是命令行助手。运行编号 6886be8e-d94c-4c82-a616-fd9295fd1836。原始 JSON 在两步之间未变。read-repair 有 SKILL_ERROR，Trace 含模拟单号，不含工单详情。测试身份及查询条件需要对照测试和 lookup.js。 |
| 7 | 登录隔离 Linux ARM64 主机。普通用户、Node 22.23.5、npm 10.9.9、端口 3110 可用，测试容器无持久卷。 |
| 8 | Codex 写并执行 `bash ops.sh deploy v1`，服务器用 npm ci 安装。进程在 releases/v1，数据在 shared/repairs.sqlite。用 SSH 隧道打开 `http://127.0.0.1:18080/repair`，核对模拟单 BX4259A42B9F3ADDEA。 |
| 9 | `bash ops.sh deploy v2` 后标题含 2.0，保留了 v1 和备份。指定模拟单的一次请求返回 503，普通重试 200，进程仍在 releases/v2。 |
| 10 | 未重跑。按请求号 `78149a9e-c36f-4f2a-aff6-4296baa061fe` 在 shared/logs/v2.log 查到 503 和 LAB_ONE_SHOT_FAULT。核对运行目录和 dist/modules/repair.module.js 的 Repair.find，已查到工单，返回前触发一次性故障。 |
| 11 | Codex 补上回退命令并执行 `bash ops.sh rollback v1`，指针和实际进程回到 releases/v1，保留 v2 和两次快照。三次只读核对，v1 文件摘要、数据库 inode 和工单行内容摘要一致。两次 Chrome 验证均为本人 200、刷新 200、跨户 404、两人 CSV 隔离。 |

摘要范围为应用 JavaScript、index.html、package.json 和 package-lock.json，不包含 node_modules。登录会写入会话，只比较工单数据，未比较整库文件。本轮只发送官网 11 条中文主提示词，独立核对在项目外完成。试验结束已停掉容器。

能直接观察到的框架作用是按名称找交付入口与建议测试、按编号回看助手调用。两组都能完成基础功能和权限隔离。服务器部署、定位网页请求和回退靠应用脚本和日志。没有使用独立的 Infra 或 Deploy，也没有做公网验收。
