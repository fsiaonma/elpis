# 配置 Skill 与项目交接

第一次用 Elpis？直接[用 Codex 做项目](https://fsiaonma.github.io/elpis/#guide/collaboration.md)。想让下一次开发沿用同一套检查方法，再配置开发 Skill。

- **开发时**　Codex 可以读取 `elpis-dev`，按项目规则创建、修改和验证代码。
- **运行时**　应用内 Agent 可以调用业务 Skill，例如库存示例的 `read-stock`。授权、日志和测试仍要在应用里实现。

## 让 Codex 读取开发 Skill

**3.1.0 预览可选。** 仓库提供一个 Codex 开发 Skill。正式 3.0.0 没有这个文件，可以直接使用项目说明。

1. 在 Elpis 源码或已审核的候选包里找到 [skills/elpis-dev/SKILL.md](https://github.com/fsiaonma/elpis/blob/main/skills/elpis-dev/SKILL.md)，核对来源并阅读内容。
2. 将它放在**你的应用根目录**下的 `.agents/skills/elpis-dev/SKILL.md`。路径应由自己控制，遇到链接或已有文件先检查，保留本地修改。
3. 重新打开项目，开启新会话。检查 Codex 是否能找到 elpis-dev，再发送下面的消息。

```text
$elpis-dev 只读检查员工系统。列出框架版本、调岗接口、权限检查和测试命令。
给出文件位置，标明缺失项，不修改文件或启动应用。
```

**怎么看生效**　先确认会话识别了该 Skill，再核对回复引用的真实路径。未发现时检查工作目录和安装位置，或直接附上已审阅的文件。升级前比对修改，停用时只移除本次放置的副本。

## 把团队规则写进 AGENTS.md

Skill 说明通用做法，AGENTS.md 记录这个项目的规则。将下面的消息发给已有项目中的 Codex。

```text
将启动、停止、查日志、调岗权限、回归测试和回退步骤合并到 AGENTS.md。
保留已有约定，标明未验证项。只使用测试数据，不写入令牌、真实姓名和完整日志。
```

下一次打开同一项目，让 Codex 按文件复跑一次调岗测试。若它没有读取项目指令，直接附上 AGENTS.md。没有开发 Skill 也可以这样交接。

<details>
<summary>已有能力声明时，展开查看 AGENTS.md 范例</summary>

以下假设项目已将调岗登记为 employee.transfer。按本地清单替换 ID，缺少声明时先[登记一项真实业务](https://fsiaonma.github.io/elpis/#guide/capability.md)。

```md
在含 elpis.capabilities.json 的应用根目录工作。核对分支、锁文件、授权范围，保留已有改动。
只使用已安装的本地 CLI。缺失时说明原因，不自动下载。
- ./node_modules/.bin/elpis --help
- ./node_modules/.bin/elpis capability list
- ./node_modules/.bin/elpis capability show employee.transfer
- ./node_modules/.bin/elpis capability verify employee.transfer
- ./node_modules/.bin/elpis capability impact employee.transfer --strict

列出规则、实现、调用方和测试。先看 coverage，范围外标为未知。旧快照不得自动覆盖。
not-run 表示业务测试未运行。审查脚本后在授权范围内复跑，并记录命令和结果。
只用本地虚构数据，严禁读取密钥和未授权记录。修改前补反例，改后复查原有功能和权限。
```

离线参考文件在 node_modules/@fsiaonma/elpis/docs/guide/ai-maintenance.md。核对锁文件和 CLI，主分支文档可能领先已安装版本。

</details>

## 让应用里的 AI 调用业务 Skill

例如给员工系统增加部门查询。应用开发者需要实现这个 Skill，放在应用的 app/skills 目录。不要把开发用的 SKILL.md 放到运行时目录。

```text
给员工系统增加只读的部门查询 Skill。复用现有服务端授权和字段过滤，身份只取自受信会话。
用本地模拟模型测试。即使模型声称自己是管理员，未授权时也不能读取员工数据。
```

- **监控**　用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 按 runId 回读获准查看的 Trace，核对实际执行的 Skill 和版本，结合数据访问记录检查读取对象。
- **安全**　使用内置 AI HTTP 时由应用配置 ai.access。核对越权请求读取 0 次，获准时只返回允许的字段。
- **质量**　用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 分别检查工具结果和最终回答。先写预期，再运行测试。

想先看可运行的例子？[用固定模型试跑库存查询](https://fsiaonma.github.io/elpis/#guide/ai-maintenance.md)。示例里的 read-stock 会复用服务端规则，测试能发现“工具成功、回答错误”。
