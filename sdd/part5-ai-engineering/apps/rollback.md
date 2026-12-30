# APP-03 · 应用回退与复验

只对已审查的本地 Git 对象运行。脚本导出指定提交，在独立临时目录执行该项目自己的 npm 脚本，结束后移除本次临时目录。不能将不受信任的代码当作数据。运行环境需能安装锁定依赖，本地服务检查需要监听回环地址，Lens 需要本机浏览器。

```sh
node --test sdd/part5-ai-engineering/apps/*.test.cjs
node sdd/part5-ai-engineering/apps/replay.cjs radar /absolute/path/to/elpis-radar baseline
node sdd/part5-ai-engineering/apps/replay.cjs radar /absolute/path/to/elpis-radar <完整提交号>
```

`baseline` 使用 [清单](apps.json) 的固定版本，Demo 原始提交无 test。第二种调用只接受完整的新提交，要求安装 3.0.0，按清单独立重装、运行构建和回归。新提交必须提供声明、直接调用方检查、业务复验和站点检查。用主仓的 playwright-core 和本机 Chrome 访问各自的静态产物。浏览器执行器只负责验证，应用的依赖、构建、测试和运行均在各自的临时目录。Radar 用合成源生成测试归档再离线重建，RAG 执行 build:demo。在已有缓存时设置 npm_config_offline=true。输出以 REPLAY OK 结尾才算完成。

复验旧源码不能证明数据库、外部队列或旧密钥可直接回退。参见[部署前后的约束](standard.md)。CI 中的单应用验证始终独立于以上显式检查。
