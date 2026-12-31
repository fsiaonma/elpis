# 给 Codex 选一个 Skill

Elpis 的四个项目 Skill 分别帮助 Codex 开发功能、排查慢请求、检查权限和验证修复。安装后重开会话，选一句发给 Codex。

<details>
<summary>第一次使用？安装到当前项目</summary>

如果项目里没有这些文件，[不安装，直接做项目](https://fsiaonma.github.io/elpis/#guide/collaboration.md) 也可以。

**有对应版本的源码**　审核 skills 目录和安装脚本。把需要的 Skill 文件夹复制到应用目录的 .agents/skills/ 下。例如，开发项目只需 .agents/skills/elpis-dev/SKILL.md。

**已在应用中安装 Elpis**　在应用根目录执行第一条命令预览。核对路径后再执行第二条。

```sh
node node_modules/@fsiaonma/elpis/starter/skills.cjs
```

```sh
node node_modules/@fsiaonma/elpis/starter/skills.cjs --write
```

用源码安装全部四项时，将上面的脚本路径换成源码里 starter/skills.cjs 的绝对路径。只在自己控制的应用目录操作。

最后，开启新会话，输入 $elpis- 查看可用项。若未出现，确认当前目录、路径和项目信任设置。也可直接附上审核过的文件。

安装只写当前项目，已有不同内容或链接会停止。升级前先比对并保留自己的改动。停用时只移走这次放入的目录，再开新会话。

</details>

## 开发项目

```text
$elpis-dev 帮我建一个员工管理系统，能新增员工、调岗，支持只读账号。
```

拿到本地地址，新增一名测试员工，刷新后还能找到。

## 排查慢请求

```text
$elpis-observe 调岗很慢。用脱敏日志查这次请求，告诉我时间花在哪。
```

看到耗时和依据。缺少分段记录时，知道下一步该补什么。

## 检查权限

```text
$elpis-security 用测试账号检查只读用户能否删除员工，核对数据有没有变化。
```

请求应被拒绝。再查员工记录和写入次数，确认没有改动。

## 验证修复

```text
$elpis-eval 调岗后刷新又回到原部门。先复现，再用同一用例验证修复。
```

同一测试修复前失败、修复后通过。只读账号仍不能修改数据。

<details>
<summary>有需求文档时，四个 Skill 怎样协作？</summary>

给开发助手一句「按 docs/调岗.md 实现调岗审批」。涉及新业务、跨模块或权限变更时，助手先把验收条件写进 spec.md，在 plan.md 里核对入口与影响范围，再将 tasks.md 的任务逐项关联到条件。已有 Spec Kit 项目沿用原目录。小修正直接验证。

例如 T-02 对应 AC-02「只读提交被拒，写入为零」。运行核查定位请求，权限检查核对写入计数，质量回归复跑同一个样例。拿不到写入记录时保留未验证。获准写入时把脱敏证据追加到同一任务，只读时只给建议。规则变化时保留原记录并重开任务。

</details>

<details>
<summary>交给下一个会话</summary>

请 Codex 将启动、停止、查日志、权限规则、测试和回退方法合并到现有 AGENTS.md，保留原有约定。新会话只看项目文件，复跑一次调岗测试。

</details>

<details>
<summary>已有能力声明时，展开查看 AGENTS.md 范例</summary>

以下假设项目已将调岗登记为 employee.transfer。按本地清单替换 ID，缺少声明时先[登记一项真实业务](https://fsiaonma.github.io/elpis/#guide/capability.md)。

```md
在含 elpis.capabilities.json 的应用根目录工作。核对分支、锁文件、授权范围，保留已有改动。
从 sdd/README.md 或已有功能索引查找规格、方案和任务。核实最近证据和下一步后继续。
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

<details>
<summary>开发 Skill 与应用里的 AI 有什么区别？</summary>

这四个 Skill 给 Codex 提供开发方法。它们不会启动监控服务，也不会自动授予权限或替你批准验收。

应用里的 AI 要查询数据，需要开发者接入业务 Skill，例如库存示例中的 read-stock。由服务端校验身份和对象权限。用 [Observe](https://fsiaonma.github.io/elpis/#guide/observe.md) 按 runId 核对获准查看的 Trace 和实际取数，再用 [Eval](https://fsiaonma.github.io/elpis/#guide/eval.md) 检查回答。

[试跑库存示例](https://fsiaonma.github.io/elpis/#guide/ai-maintenance.md)

</details>
