# 如何与 AI 协作

选一个练习，复制第一条消息给 Codex。核对计划后再发第二条。三个练习都无需模型密钥。

## 先选一个任务

- [创建传统应用](#guide/collaboration.md#创建传统应用)
- [分析已有变更](#guide/collaboration.md#分析已有变更)
- [接入 Agent](#guide/collaboration.md#给应用增加-agent)

## 第一次对话

### 创建传统应用

**准备**　用 Codex 打开空目录，附上[快速开始](#guide/quick-start.md)。需要 Node.js 22.12+、npm 9+、联网安装权限和浏览器。

#### 请 Codex 先列计划

```text
请按 Elpis 快速开始做一个问候页面。用户改名后，页面从接口获取新的问候。
先只读检查环境，列出文件、安装命令和端口，等我确认再动手。
```

核对依赖来源和脚本。确认 my-app 目录还不存在，9002 和 8080 端口都空闲。

#### 确认后，创建并启动页面

```text
确认在新的 my-app 里安装和开发。设置 aiRuntime: false，保留接口签名。
启动后用浏览器把名字改为 Mina，对比接口和页面，再测试无签名请求和正常重试。
给我本地地址、验证结果和停止命令。我确认验收后再停止服务。
```

#### 核对页面和接口

- **打开首页**　初次显示 Hello, Elpis。
- **输入 Mina，点「打招呼」**　页面和接口返回的 data.text 都是 Hello, Mina。
- **直接访问接口**　打开 `/api/hello?name=Mina`，即使 HTTP 状态为 200，响应也应为 success: false、code: 445。回到页面正常提交仍能成功。

只看到启动日志？按[启动步骤](#guide/quick-start.md#7-启动)重开两个终端，分别运行 `npm run build:dev` 和 `npm run dev`，再用浏览器检查。

### 分析已有变更

**准备**　按[库存示例](#guide/ai-maintenance.md#从库存例子开始)做到 cd stock。按[调用影响](#guide/repomap.md)建立快照，新增 src/report.js 后保留旧快照。在 stock 目录打开 Codex。

#### 找到依赖库存字段的代码

```text
同事加了报表，我想把库存返回的 available 改名。请只读检查声明、代码和测试。
列出使用这个字段的位置、不确定的地方和复查命令。等我确认，不要改文件。
```

检查计划是否覆盖 stock.read、返回字段的 src/stock.js 和测试 check.js。缺声明或快照时先列出缺口。

#### 确认后，对比两次查询

```text
确认只用本地 Elpis CLI。先看帮助，用 capability list、show 和 verify 核对 stock.read。
对比 capability impact stock.read 和加 --strict 的结果，报告范围、退出码和遗漏。
只打印新快照候选，不覆盖快照、不运行报表、不改业务。
```

#### 核对调用范围

- **普通查询**　沿用旧记录，仍显示 matched。
- **严格重扫**　发现两处直接引用，返回 stale，退出码为 3。先暂停改名。
- **检查候选**　核对 src/report.js 和 src/stock.skill.js。报表只有导入，尚不能证明它读取了 available。

别漏掉 src 目录以外的 check.js 和 agent.js。前者断言该字段，后者用它生成回答。看到 acceptance: not-run 表示业务测试尚未运行。

### 给应用增加 Agent

**准备**　按[普通服务副本](#guide/ai-maintenance.md#从普通服务接入-agent)完成第一段命令。看到 stock.read OK 后，在 service 目录打开 Codex。练习只用合成数据和固定模型。

#### 先说明谁能查库存

```text
让应用里的 clerk 回答“A1 还有多少库存？”请只读检查普通服务和上一级已安装包的 examples/stock。
说明 read-stock 如何复用服务端授权，怎样验证无权时零读取、有权时只读一次。等我确认再接入。
```

核对规则。只有获准访问北仓的人能查 A1。身份取自服务端，结果只含 sku 和 available，不能泄露成本。

#### 确认后，接入并运行测试

```text
确认只在练习副本中增加随包的 src/stock.skill.js 和 agent.js，保留原服务和预期。
运行 node check.js 和 node agent.js。分别报告拒绝、获准但答错、修复后的读取次数、返回字段和回答。
不接外部模型或真实数据。
```

#### 核对读取次数和回答

- **无权查询**　读取 0 次，不返回库存数据。
- **获准但答错**　读取 1 次，第一版只说“已完成”。此时应能看到 answer-mismatch。
- **修复后**　获准时回答“A1 库存 7”，并出现 passed (fixed)。

如果只看到 failed → succeeded，还要检查[运行记录](#guide/observe.md)和[回答判据](#guide/eval.md)。工具调用成功后，回答仍可能出错。

## 换成自己的项目

[用一句需求开发员工管理系统](#guide/assistant.md) · [试用 3.1.0 模板](#guide/codex-3.1.md) · [核对登录与授权](#ai/api.md#接入受信身份)

请只提供获准使用的测试数据。让 Codex 留下改动、命令和实际结果，标明因缺少权限而未验证的步骤。
