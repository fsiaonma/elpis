# 从 2.1.6 升级到 2.2.0

> 本页保留 2.2.0 发布时的环境与试装步骤。从 2.2.0 升级到当前版本请使用 [3.0 迁移指南](./upgrade-3.0.md)。

只使用现有功能的项目可以直接验证原配置。先检查生产构建、会话续写和 Trace，再决定是否启用参数校验或替换会话存储。完整变更见[更新日志](#changelog.md)。

## 1. 确认当前安装方式

使用 Node.js 20.x（至少 20.19.0）或 22.12.0 及以上版本，搭配 npm 9 或更高版本。在业务项目中记录以下结果，并保存升级前的清单、锁文件和配置。

```bash
node -v
npm -v
npm ls @fsiaonma/elpis --depth=0
node -p "require.resolve('@fsiaonma/elpis')"
```

如果输出指向框架源码目录，先确认是否在使用 `npm link` 或 `file:`。本地链接会直接反映框架工作树的版本。请在独立副本试装，避免覆盖日常开发使用的链接。

## 2. 选择一种安装方式

### 从 npm 安装正式版

在业务项目的测试分支执行以下命令。检查清单和锁文件差异，按项目的版本管理策略提交。

```bash
npm install --save-exact @fsiaonma/elpis@2.2.0
```

### 发布前试装

如果需要在业务发布前通过本地归档验证，可以从框架的 `v2.2.0` 标签构建。已有归档可跳过这一步。请在框架源码目录中执行以下命令。

```bash
npm ci
npm pack
```

将生成的 `fsiaonma-elpis-2.2.0.tgz` 放在业务项目临时副本的上一级目录。在副本内按原锁文件准备依赖，再临时安装归档。以下命令不会把包路径写进清单或锁文件。

```bash
npm ci
npm install --no-save --package-lock=false ../fsiaonma-elpis-2.2.0.tgz
```

两种方式都应在业务目录确认实际加载的包版本为 `2.2.0`。

```bash
node -p "require(require('node:path').join(require('node:path').dirname(require.resolve('@fsiaonma/elpis')), 'package.json')).version"
```

## 3. 先验证原有功能

沿用项目已配置的脚本。下列命令适用于分别构建服务端和前端的项目，缺少对应脚本时需单独验证该功能。

```bash
npm run build:modules --if-present
npm run build:prod --if-present
npm test --if-present
```

| 检查项 | 验收方法 |
| --- | --- |
| 服务与 Job | 启动服务，检查鉴权和常用接口。运行一个无副作用的 Job，确认依赖注入和关闭流程正常。 |
| 前端 | 检查生产构建退出码和各入口模板，打开含共享样式、分组菜单与侧栏的页面。构建返回非零时先处理首个错误。 |
| Agent | 对同一输入分别调用普通接口和 SSE，核对步骤、增量及最终回答。用原有 `threadId` 续写，确认之前的消息仍可读取。 |
| Trace | 按旧 `runId` 查询历史。只在两个时间戳均存在时计算差值，保留 0 毫秒。并行步骤的耗时之和可能超过总耗时。 |
| 存储异常 | 在测试环境模拟读取失败，确认本轮没有覆盖历史。若保存失败，先核实工具副作用和会话写入结果，再决定是否重试。 |

框架根入口、`@fsiaonma/elpis/nest` 和 `@fsiaonma/elpis/types/express` 的导入方式保持不变。此次升级无需迁移旧 Trace 或默认文件记忆，也无需同步更换 TypeScript 主版本。新项目配置见[快速开始](#guide/quick-start.md)。

## 4. 按需开启新功能

- **工具断言**　验证「调用过」用 `stepsCalled`，验证「成功过」用 `stepsSucceeded`。两者区分大小写，拒绝执行的步骤不计入。旧用例可继续使用 `stepsContain`。见 [Trace 与 Eval](#ai/trace-eval.md)。
- **参数校验**　默认关闭。先核对现有 Skill、Tool 和 MCP 的 Schema，再设置 `ai.guardrail.validateArguments: true`。用一组合法和非法参数确认拦截行为。见 [Guardrail](#ai/guardrail.md)。
- **会话存储**　默认继续写文件。配置 `ai.store.memory.use` 后由自定义类读写，没有自动迁移。切换前备份并导入所需历史。`maxTurns` 按消息条数计算，默认 20 条。跨进程并发需由存储协调。见[会话记忆](#ai/memory.md)。
- **反馈与隔离**　[反馈转用例](#ai/trace-eval.md)需要应用提供脱敏函数和独立审核记录。[外部执行](#ai/sandbox.md)需要适配器和隔离服务。本地等待超时不能证明远端任务已经终止。

## 5. 回退

临时试装可以直接弃用副本。正式升级后若需回退，先停用新接口和配置，恢复升级前的应用代码、`package.json` 和 `package-lock.json`，再执行 `npm ci`、重新构建并重启。原来使用本地链接的项目需恢复原链接和对应的框架构建。

若已更换存储，先暂停写入并核对切换后的新增消息，按业务方案同步回原存储。最后复测登录、会话续写和历史 Trace 查询。
