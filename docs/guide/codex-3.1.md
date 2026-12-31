# 用 Codex 创建和接手应用

从 npm 安装 Elpis，选一个小项目，走一遍创建、接手和验证。Web 模板提供带签名接口的问候页面。离线 Agent 模板用模拟数据查库存，演示服务端查对了、助手却答错了的情况。两者都不需要模型密钥。

也可以[直接向 Codex 描述业务需求](#guide/collaboration.md)。[四个可选 Skill](#guide/assistant.md) 分别用于开发、排查慢请求、检查权限和验证修复。它们供编程助手使用，不会被应用内 Agent 加载。

## 1. 安装并预览

准备 Node.js 22.12+ 和 npm 9+。在空目录运行以下命令（macOS、Linux 或 WSL）。已安装 Elpis 时只需运行最后两行。两次预览都会列出文件，`write: false` 表示未创建项目。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent
```

## 2. 选一个模板创建

核对清单后，只执行下方一组命令。目标目录必须尚不存在。`--write` 会写入项目文件，不会安装依赖或启动服务。

### Web 问候页面

```sh
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web --write
cd my-web
```

### 离线 Agent

```sh
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent --write
cd my-agent
```

## 3. 核对第一条测试

在生成的项目里阅读 `AGENTS.md` 和 `package.json`，确认项目锁定了生成模板时使用的 Elpis 版本。审核安装和测试脚本后运行以下命令，保留生成的锁文件。已有项目请保留原锁和指令，参阅 [DEVELOPMENT.md](https://github.com/fsiaonma/elpis/blob/main/DEVELOPMENT.md)。

```sh
npm install
npm test
```

- **Web**　看到 `hello.read OK` 说明问候函数通过。页面另验，按 `AGENTS.md` 启动后输入 Mina，页面与接口都应返回 `Hello, Mina`。无签名请求应返回业务码 445。
- **Agent**　无权时读取 0 次，获准时读取 1 次。测试复现错误回答，再用相同库存核对修复，输出 `stock.read answer-mismatch -> passed (fixed)`。

## 4. 改动前先查影响

在 `elpis.capabilities.json` 找到业务 ID。只运行当前项目对应的命令。

**Web**

```sh
./node_modules/.bin/elpis delivery hello.read --plan
```

**Agent**

```sh
./node_modules/.bin/elpis delivery stock.read --plan
```

`--plan` 只读。看 `candidateCallers`、`local.command` 和 `gaps`。例如库存模板会列出 `src/stock.skill.js` 和 `npm run verify:stock.read`。`acceptance: not-run` 表示这一步没有运行测试。`identity.state` 为 `unresolved` 时只做合成数据演示，真实身份与访问范围留给应用负责人确认。

## 5. 验证改动并交接

首次在新模板中打印候选快照。按 `elpis.capabilities.json` 核对扫描目录、调用方和业务规则。

```sh
./node_modules/.bin/elpis capability snapshot
```

审核后，把这份 JSON 保存为应用根目录的 `elpis.impact.json`。已有快照先对比差异，保留旧基线。检查保存的快照。

```sh
./node_modules/.bin/elpis capability snapshot --check
```

确认结果为 `matched`，再审查 `delivery.cjs` 的独立预期、npm 脚本与钩子。获准后运行模板的服务端检查。

```sh
npm run delivery
```

- `passed` 只覆盖本次合成数据检查。Web 看 `requestId`，Agent 看 `runId`。页面、真实用户权限和线上模型仍需分别验证。
- `failed` 时保留失败用例。例如库存为 7，助手却只答“已完成”。按同一个 ID 对照读取记录和回答，修复后复跑，确认拒绝路径仍为零读取。
- `incomplete` 时先看 `gaps`，补齐证据。已有应用需要自行配置检查。直接运行 `elpis delivery <id>` 会执行应用的 `elpis.delivery.cjs`，须先审核并取得授权。参阅[业务验收指南](#guide/ai-maintenance.md)。

在 `sdd/README.md` 找到对应任务，记录版本、脱敏结果、未验范围和复跑命令。下次会话可使用 `$elpis-dev`，也可以直接发送这段话。

```text
请先只读查看 AGENTS.md、sdd/README.md、elpis.capabilities.json 和 check.js。
找到本次需求的规格、方案和任务，核对业务入口、权限、调用方和测试命令。
告诉我哪些结果仍有效，下一项任务是什么，还有哪些证据缺失。
```

## 从一份业务需求开始

假设调岗规则写在应用的 docs/调岗.md。可以把下面这句话交给使用开发 Skill 的 Codex。

> 请按 docs/调岗.md 增加审批。先列出需要我决定的权限问题，确认后再开发。

助手会用规格驱动开发（SDD）整理这次变更。打开 sdd/README.md，沿着同一行查看三个文件。

- **spec.md** 记录需求来源与验收条件。例如 AC-02 要求只读用户提交被拒，写入和通知均为零。
- **plan.md** 记录实际调用方、授权和回退方案。已有能力声明时，先查 [RepoMap](#guide/repomap.md) 的覆盖范围。
- **tasks.md** 按条件列出测试、实现和复验任务。例如 T-01 先用只读身份复现 AC-02，T-02 修复后重跑，同时验证有权提交。

Web 和离线 Agent 模板分别用问候和库存生成一组未验证的示例。实际业务由编程助手根据需求另行整理。已有 Spec Kit 项目沿用原功能目录，无需安装新工具。局部小改可直接验证。

## 按需保留执行摘要

获准保留运行记录时，可用 `ai.store.trace.mode = "summary"` 记录业务调用、版本和结果，省去简历和问答原文。已有 Trace 不会自动改写。

<details>
<summary>怎样启用和检查执行摘要？</summary>

先用虚构数据确认所装的 Elpis 支持摘要模式。旧版可能忽略配置、写入原文。[回退前](#guide/upgrade-3.0.md)恢复原来的隐私策略。

1. 在服务端将 ai.store.trace 设为 { mode: 'summary', path: '.elpis/audit' }。使用受限目录和固定的非敏感名称，登记业务 Skill 和版本。
2. 运行结束后，有权限的操作者按同一 runId 等待 flush 并读取 load。检查终态和 [实际分派](#guide/observe.md)。写后回读不一致会报保存失败。
3. 对照受信数据访问记录和本次回答验收。摘要不包含原文，也无法通过浏览器 Trace 接口查看。另行设置日志、记忆和文件清理期限。

</details>

**验收提醒**　最初两份简历应用都把运行记录丢弃了。启用摘要后，仍需分别核对实际读了哪份简历、返回了什么、回答是否正确。缺少证据时标为未验证。[查看如何核验回答](#guide/ai-maintenance.md)。
