# 非招聘业务对照

从仓库根目录运行 `node sdd/part6-delivery/lab/business/install.cjs /absolute/path/to/elpis.tgz /absolute/path/to/new-directory`，需有离线 npm 缓存及本机回环权限。四个子目录须不存在，完成后由操作者保留或清理。逐行输出可与 [R26 基线](../../sessions/r26.json) 对照。

每个应用只安装同一份本地包，锁文件的 integrity 须与归档一致。安装器生成项目源码、自测和原有配置，先确认原自测通过。外部判断器验证缺陷确实导致业务断言失败，再只替换业务函数并复验。合成身份由应用注入。Web 使用真实 Nest 路由与 Vue 页面共用的提交函数，未做浏览器渲染验收。退款只写测试目录的模拟账本，HTTP 和每次 Job 分属不同进程。问答通过框架 Job、Agent、Skill、固定本地模型与按 runId 落盘的 Trace。检索、指标和缓存是应用数据副本，不访问外部数据库。这里的对照不能计入独立助手交付率。
