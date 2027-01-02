# 用 Codex 创建和接手应用

在空目录告诉 Codex 你的需求，让它安装 `@fsiaonma/elpis`、阅读 `DEVELOPMENT.md`，按需求写业务和测试。直接在当前目录开发时，安装后跳到第 3 节。接下来的预览和初始化仅用于另建项目。

也可以[直接向 Codex 描述业务需求](#guide/collaboration.md)。[四个可选 Skill](#guide/assistant.md) 分别用于开发、排查慢请求、检查权限和验证修复。它们供编程助手使用，不会被应用内 Agent 加载。

## 1. 安装并预览

准备 Node.js 22.12+ 和 npm 9+。在空目录运行以下命令（macOS、Linux 或 WSL）。已安装 Elpis 时只需运行最后两行。两次预览都会列出文件，`write: false` 表示未创建项目。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent
```

## 2. 可选，另建一个空项目

仅当清单恰好为 `package.json`、`.gitignore`、`AGENTS.md` 和 `sdd/README.md` 时，才选择一组命令。如果旧版脚本列出演示文件，请跳过写入，直接在当前目录开发。目标目录必须尚不存在。`--write` 会写入项目文件，不会安装依赖或启动服务。

### Web 开发指引

```sh
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web --write
cd my-web
```

### Agent 开发指引

```sh
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent --write
cd my-agent
```

## 3. 写自己的第一条业务规则

在新项目中核对 `package.json` 的框架依赖与来源，再安装并保留锁文件。试装本地候选包时先把依赖改为同一份归档的绝对路径，避免装回同号正式包。

```sh
npm install
./node_modules/.bin/elpis --help
```

现在只有框架和开发指引。把自己的需求交给 Codex，先约定允许和拒绝的行为，再写测试、实现和能力声明。可以这样说。

> 给我的报修系统加一条规则。提交人只能看自己的报修单。先写一个跨账号访问失败的测试，跑通后把实际实现和测试登记到 elpis.capabilities.json。

## 4. 改动前先查影响

在已有声明的项目中查看能力 ID。

```sh
./node_modules/.bin/elpis capability list
```

将下方的 `$ID` 设置为清单里实际存在的 ID。`--plan` 不运行测试。`acceptance: not-run` 表示还没有执行验收。查看 `candidateCallers`、`local.command` 和 `gaps`。

```sh
./node_modules/.bin/elpis delivery "$ID" --plan
```

## 5. 验证改动并交接

先生成候选快照，核对来源目录、调用方和业务规则。

```sh
./node_modules/.bin/elpis capability snapshot
```

审核后将 JSON 保存为 `elpis.impact.json`，已有快照先比较差异。再核对是否为 `matched`。

```sh
./node_modules/.bin/elpis capability snapshot --check
```

先运行自己写的测试。若应用已接入 `elpis.delivery.cjs` 和独立预期，审查脚本并获准后再运行以下命令，它会执行应用代码。

```sh
./node_modules/.bin/elpis delivery "$ID"
```

`passed` 只覆盖本次检查。`failed` 时保留失败请求，用 requestId 或 runId 核对 Trace。`incomplete` 时检查缺失的证据。重开 Codex 后用 `$elpis-dev` 或直接让它读 AGENTS.md、实际需求、测试和脱敏验收记录，再继续开发。

## 从一份业务需求开始

假设调岗规则写在应用的 docs/调岗.md。可以把下面这句话交给使用开发 Skill 的 Codex。

> 请按 docs/调岗.md 增加审批。先列出需要我决定的权限问题，确认后再开发。

助手会用规格驱动开发（SDD）整理这次变更。打开 sdd/README.md，沿着同一行查看三个文件。

- **spec.md** 记录需求来源与验收条件。例如 AC-02 要求只读用户提交被拒，写入和通知均为零。
- **plan.md** 记录实际调用方、授权和回退方案。已有能力声明时，先查 [RepoMap](#guide/repomap.md) 的覆盖范围。
- **tasks.md** 按条件列出测试、实现和复验任务。例如 T-01 先用只读身份复现 AC-02，T-02 修复后重跑，同时验证有权提交。

首次初始化只提供空索引。让编程助手根据实际需求建立记录。已有 Spec Kit 项目沿用原功能目录，无需安装新工具。局部小改可直接验证。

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
