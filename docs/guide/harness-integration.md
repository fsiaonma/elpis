# 五项目联动

本页说明如何用同一个合成项目，把 RepoMap、Context、Sandbox、Observe 和 Eval 串成一条可核对的本地链路。五个产品仍可独立使用；这里只提供可拆分的参考应用，不把它们绑成必装依赖。

先看结论，再逐步查证：

1. **RepoMap** 给出 `src/review.ts → src/latency.ts` 的静态依赖边，引用在第 1 行。
2. **Context** 在同一快照找到 `CONTRIBUTING.md` 的工程约定：严格大于 200 ms 才超标，恰好 200 ms 不算。
3. **Sandbox** 用同一 Skill `review_latency` 跑两版受信序列化。修复前检查程序失败；修复后算出 6 次中仍有 1 次超标。修好检查程序，不等于服务性能变好。
4. **Observe** 导入这两次实际调用的脱敏记录。有文字回答，不代表 Skill 成功。
5. **人工审核** 核对预览批次、来源和警告。未批准不得写入 Eval。
6. **Eval** 对同一预期判定“之前失败、修复后通过”，并能回查来源。

[中文体验](./harness/index.html#/zh) · [English demo](./harness/index.html#/en)。页面只读一份合成样例，不会运行本地检查或写入后端。

## 准备

使用 Unix 环境、Node.js 22.13 及以上的 22.x、Git 和 tar。工作区路径要短，便于创建 Unix socket。以下五个仓库须与 `elpis` 同级，并已有与锁文件匹配的可信 `node_modules`。Observe 还需要与当前 Node 版本匹配的 `better-sqlite3`。

- `elpis-repomap@142de03`、`elpis-context@69ee03d`、`elpis-sandbox@f9f4520`
- `elpis-observe@53907fc`、`elpis-eval@a968e5d`

保留产品原仓只读。版本或依赖不齐时，在独立工作区准备对应版本的副本。以下命令从 `elpis` 根目录开始，在同一终端逐行执行。提示 `Lab:` 时，输入 `init` 打印的实验室编号。

```bash
cd examples/harness-integration
node qa/lab.mjs init
printf 'Lab: '; read -r LAB
node qa/lab.mjs run "$LAB" cli.mjs doctor
```

`init` 会核对相邻仓版本、锁文件和已有依赖，复制后端白名单并编译副本。它不会安装依赖、启动默认开发脚本、读取 `.env` 或连接现有服务。`doctor` 只检查版本、锁摘要和模块是否就绪；失败时给出缺什么，不会回退到原仓。

不要运行 `dev:vm`、`dev:live`、`test:linux`，不要操作容器或虚拟机。真实引擎需要另行授权。本地受控联动通过，不等于容器隔离已验证。

## 最短路径

```bash
node qa/lab.mjs run "$LAB" cli.mjs prepare
printf 'sessionId: '; read -r SESSION
node qa/lab.mjs run "$LAB" cli.mjs review "$SESSION"
```

`prepare` 冻结合成快照，跑两端分析、两版 Skill、Observe 入库和读回，停在待审核。此时没有 Eval 报告。提示 `sessionId:` 时，输入 `prepare` 返回的 `sessionId` 值，不带引号。

`review` 展示两份回答、批次、来源和警告。核对同一项目、不同运行、同一用例 `latency-01` 和相同断言，再分别输入 `approve` 或 `reject`。只有两项都批准后，才执行下面两条命令。批准有效期为 30 分钟；拒绝后想重新考虑或批准过期时，重新运行 `review`。

```bash
node qa/lab.mjs run "$LAB" cli.mjs evaluate "$SESSION"
node qa/lab.mjs run "$LAB" cli.mjs inspect "$SESSION"
```

`evaluate` 只提交批准后未变动的预览批次。`inspect` 读取本地保存的 Observe 来源和审核状态，并通过 Eval 接口重读两份报告和比较结果。

缺服务时，参考应用会失败并停下，不会自动切到静态演示。

## 怎样读一次结果

先看 `inspect` 输出中的 `persisted`：`beforeStatus` 为 `failed`，`afterStatus` 为 `passed`，`valid` 为 1，`counts.fixed` 为 1，`counts.regression` 和 `counts.incomparable` 均为 0。再按下列字段回查：

| 字段 | 含义 |
| --- | --- |
| `sessionId` | 本轮会话 |
| `index.snapshot.digest` | 冻结目标的字节指纹 |
| `index.repomap` | `reportId` 指向报告，`claimId` 指向依赖声明 |
| `index.context` | `reportId` 指向报告，`knowledgeId` 指向已接受约定 |
| `source.before`、`source.after` | 每版的 `appRunId`、`executionId`、`observeTraceId`、`evalRunId` |
| `index.observe.projectId`、`index.eval.projectId` | 两个产品各自的项目编号 |
| `review` | 审核状态、审核身份和有效期 |

主向量的手算预期：测量值 `90,120,180,240,150,120`，严格大于 200 ms 的次数是 1。边界 `0,199,200` 为 0 次，`200,201` 为 1 次。

Observe 根运行状态为成功，只说明导入记录完整；修复前的 Skill 步骤仍带 `SKILL_ERROR`，回答是「计算失败」。受控步骤不会写成真实 `step.sandbox`。

## 故障与清理

证据不足、约定不一致、快照被改、引用越界或目标多出文件时，应用在分派前阻断，Sandbox 请求次数保持为零。拒绝、过期、篡改预览或来源错配时，Eval 零写入。重复 `evaluate` 保留已确认的报告 ID，不会盲目再建一份。

检查完毕后用 `clean` 清理本次会话。确认该实验室的所有会话和进程都已结束，再由创建者用 `destroy` 移除整个实验室：

```bash
node qa/lab.mjs run "$LAB" cli.mjs clean "$SESSION"
node qa/lab.mjs destroy "$LAB"
```

只清理本轮可证明归属的目录和进程。不要删除共享依赖、用户文件或历史报告。

## 独立使用

不启动整套参考应用时，仍可单独打开各产品已有入口：

- [Elpis RepoMap](https://fsiaonma.github.io/elpis-repomap/)
- [Elpis Context](https://fsiaonma.github.io/elpis-context/)
- [Elpis Sandbox](https://fsiaonma.github.io/elpis-sandbox/)
- [Elpis Observe](https://fsiaonma.github.io/elpis-observe/)
- [Elpis Eval](https://fsiaonma.github.io/elpis-eval/)

这些链接指向各产品现有文档站，不表示本轮已经部署新页面。
