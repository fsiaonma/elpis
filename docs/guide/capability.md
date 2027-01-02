# 业务能力 · Capability

假设商品页和客服助手都能查库存。仓库里还存着成本价。现在要求“只允许查询自己仓库的可用数量”，改完商品页的接口，怎么确认助手也不会读错仓库、返回成本价？

**一项业务能力描述应用可以为谁做什么、允许返回什么、怎样算做对。** 用一个稳定的 ID 把规则、入口、实现和验收用例连起来。例如 `stock.read` 表示查库存。换页面或新增一个助手，仍然可以沿用这个 ID。扣减库存的权限、影响和验收都不同，适合单独声明。

## 维护已有项目

先选一项有实际调用者的操作。找业务负责人确认授权范围和返回字段，再找实现与测试。若规则缺失，先记下疑问。当前接口返回了成本价，不能据此认定调用者有权看到它。

| 问题 | 核对方法 |
| --- | --- |
| 允许做什么 | 从应用根目录的 `elpis.capabilities.json` 找到声明，用 [Context](#guide/context.md) 查规则和验收用例，确认仍适用 |
| 哪些入口受影响 | 用 [RepoMap](#guide/repomap.md) 找声明范围内的调用方，补查动态调用、未覆盖的文件和绕过 Service 的旧入口 |
| 怎样共用规则 | 用 [Core](#guide/core.md) 把声明和执行函数绑定，分别沿 Controller 和 Skill 追到同一处 `invoke` |
| 实际做对了吗 | 用 [Observe](#guide/observe.md) 查实际步骤，用 [Eval](#guide/eval.md) 对照独立预期，核实访问对象、读取次数、返回字段和最终回答 |

登记声明后，已有接口的行为保持原样。Elpis 不会据此生成路由、注册 Skill 或授予权限。若两个入口仍各自查库，就得分别验证它们。

## 先找到一项能力

用 Node.js 22.12.0 或更高版本，在 [Elpis 源码](https://github.com/fsiaonma/elpis) 旁的空练习目录复制仓库内的库存示例。示例使用合成数据和固定模型，无需密钥、数据库或 Docker。已经按[实践教程](#guide/ai-maintenance.md)进入 `stock/` 的读者可直接运行第二组命令。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis
cp -R ../elpis/examples/stock ./stock
cd stock
```

从含有 `elpis.capabilities.json` 的目录运行。这里的 CLI 装在上一级，读取的是当前目录的声明。

```sh
../node_modules/.bin/elpis capability list
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability verify stock.read
```

1. **按用途找 ID**。在 `list` 里找到“查询授权仓库的可用库存”，记下 `stock.read`。
2. **打开声明**。`show` 给出输入 `{ sku }`、输出 `{ sku, available }`、实现 `src/stock.js#stock` 和 Skill 名称 `read-stock`。离线时 `registration` 为 `unknown`，需要在实际应用中核对注册。
3. **检查引用**。`verify` 的四项 `checks` 都是 `present`，同时 `acceptance` 仍是 `not-run`。这里只查了文件。一个只写了用途和 ID 的条目能列出，却还不能查看。见[声明字段与核验结果](#guide/capability-reference.md)。

## 再验证真实结果

先读 `README.md` 中的规则和历史依据，再检查 `src/stock.js`、`check.js`、`src/stock.skill.js` 与 `agent.js`。确认能在当前环境执行后，在 `stock/` 分别运行。

```sh
node check.js
node agent.js
```

| 看到的输出 | 说明了什么 |
| --- | --- |
| `stock.read OK` | 伪造权限和越权请求都没有读取数据。获准查询 A1 时只返回编号和数量 7 |
| `stock.read binding matched` | 当前 Skill 标记与预期能力、实现和部署版本一致 |
| `stock.read trace saved` | 运行记录已写入，可以按 `runId` 回查 |
| `stock.read failed -> succeeded` | 第一版助手两次都说“已完成”。只有获准的那次读到了库存 |
| `stock.read answer-mismatch -> passed (fixed)` | 对比两次获准的运行。第一版没回答数量，修复版才正确回答 A1 库存为 7 |

这就是需要分开验收的原因。即便助手调用成功，如果查询了别人的仓库、多返回一个成本字段，或者没有回答数量，都应留下失败记录。把预期写在独立审核的用例中，用实际取数处的记录核实访问范围。详见[核对实际访问和回答](#guide/ai-maintenance.md#核对实际访问和回答)。

## 选择接入深度

- **只想让人和编程助手找到依据**。保留原有框架，在开发环境安装 Elpis 即可。为一项已有操作写[最小声明](#guide/capability-reference.md)，逐步补齐规则、历史证据和测试。离线命令无需启动服务或模型。
- **想让多个入口执行相同规则**。把 Elpis 加入运行依赖，随应用交付声明文件。先把一条 Service 路径接到 [Core 执行绑定](#guide/core.md)，验证拒绝和返回字段，再逐个迁移其余入口。只做普通服务时可以停在这里。
- **要让 Agent 调用**。让 [Skill](#ai/skill.md) 复用同一绑定，按请求提供可信上下文，再配置 Agent 引用。分别检查[当前装配](#guide/ai-maintenance.md#核对当前应用实际装配)和真实运行。未接入的旧接口仍按原方式验收。

[如何把任务交给编程助手](#guide/collaboration.md) · [动手验证一项业务](#guide/ai-maintenance.md)
