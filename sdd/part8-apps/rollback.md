# APP-03 · 应用回退与复验

只对已审查的本地 Git 对象运行。脚本导出指定提交，在独立临时目录执行该项目自己的 npm 脚本，结束后移除本次临时目录。不能将不受信任的代码当作数据。运行环境需能安装锁定依赖，本地服务检查需要监听回环地址，Lens 需要本机浏览器。

```sh
node --test sdd/part8-apps/*.test.cjs
node sdd/part8-apps/replay.cjs radar /absolute/path/to/elpis-radar baseline
node sdd/part8-apps/replay.cjs radar /absolute/path/to/elpis-radar <完整提交号>
```

`baseline` 使用 [清单](apps.json) 的固定版本，Demo 原始提交无 test。第二种调用只接受完整的新提交，要求安装 3.0.0，按清单独立重装、运行构建和回归。有业务验证脚本时一并执行。在已有缓存时设置 npm_config_offline=true。输出以 REPLAY OK 结尾才算完成。

复验旧源码不能证明数据库、外部队列或旧密钥可直接回退。参见[部署前后的约束](standard.md)。CI 中的单应用验证始终独立于以上显式检查。
