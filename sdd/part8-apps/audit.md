# APP-01 · 基线

2026-12-29。下列应用的本地 main 均锁定正式包 2.2.0，[精确基线和命令](apps.json)用于隔离重装。先查 package.json、package-lock.json、node_modules 位置与版本，再检查 Git 状态和原有部署。当前工作区列记录工作树首轮清点，未跟踪目录逐个文件计数，包含未入库的演示资料。只在本机保留差异和未跟踪文件内容的摘要。

| 项目 | main | 当前分支 | 已安装 | 已有改动数 | 重点与触发器 |
| --- | --- | --- | --- | --- | --- |
| elpis-radar | eebbf7b | main | 2.2.0 | 0 | 定时和 main 推送可触发采集、模型与发布，隔离业务存档 |
| elpis-demo | f55bd6f | chore/elpis-3-rc | 3.0.0-rc.2.19 | 43 | 当前候选 430054e，承接受权控制和客户端适配，排除候选包。原 main 无 test，检查 Pages 来源 |
| elpis-fitroom | 2ed5869 | main | 2.2.0 | 32 | 布局求解与流式响应，docs/ 部署 |
| elpis-wayplay | a182480 | main | 2.2.0 | 33 | 路线、时距与预算，docs/ 部署 |
| elpis-careermap | 98bf5a8 | main | 2.2.0 | 32 | 旧 Trace 内部路径，docs/ 部署 |
| elpis-playlab | 32b049a | main | 2.2.0 | 1 | 校验与修复，docs/ 部署 |
| elpis-rag | fd6341b | main | 2.2.0 | 31 | 摄取 Job 与引用，main 推送构建站点 |
| elpis-lens | 32e14cf | main | 2.2.0 | 32 | 旧 Trace 内部路径与浏览器测试，docs/ 部署 |

上述工作树均未就地升级。正式版入口、声明与快照在待迁移基线尚未同时满足。主仓本地 c75e809 比原远端多一笔 Part 7 部署记录。独立 Harness 在 APP-15 专项复核。历史验收不替代本轮结果。
