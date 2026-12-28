# 五项目联动

> 本页保留 2.2 的历史演示。独立 Harness 项目已停止维护。3.0 在一个 Elpis 包内提供五项能力。运行已登记任务见 [Sandbox 受控执行](#ai/sandbox.md)。

**一句话：** 一次检查失败了，用五个工具各查一段，弄清楚到底是服务有问题，还是检查程序自己坏了。

在当时的演示中，Elpis Harness 包含五个独立产品。这一页用一个很小的例子，演示它们接在一起时各自负责什么、怎样一环接一环地给出证据。

> 想直接看效果，打开 [在线演示](./harness/index.html#/zh)（[English](./harness/index.html#/en)）。演示不需要安装，只读一份固定的样例数据，不会在你的机器上运行任何检查，也不会写入后端。

## 五个项目各做什么

| # | 项目 | 它回答的问题 | 在这个例子里查到了什么 |
| --- | --- | --- | --- |
| 1 | **RepoMap** 代码仓库地图 | 检查用到了哪段代码？ | 检查入口 `src/review.ts` 用到了 `src/latency.ts`，引用在第 1 行 |
| 2 | **Context** 项目知识档案 | 团队怎样定义“超标”？ | `CONTRIBUTING.md` 里写着：严格大于 200 ms 才算超标，恰好 200 ms 不算 |
| 3 | **Sandbox** 执行沙箱 | 真的跑一遍，结果如何？ | 修复前检查程序失败；修复后算出 6 次测量里有 1 次超标 |
| 4 | **Observe** 链路观测 | 这次运行留下了什么记录？ | 两次调用的记录都在，敏感内容已去掉，可以逐步回看 |
| 5 | **人工审核** | 这些记录能交给评测吗？ | 人核对要交接的内容、来源和警告，批准后才继续 |
| 6 | **Eval** 评测平台 | 修复前后差在哪里？ | 同一个标准下，之前失败、修复后通过 |

前两步找依据，第三步真正执行，第四步留下记录，第五步由人把关，最后一步给出对比。每一步都只用上一步确认过的内容，所以结论可以顺着往回查。

## 一个例子讲清楚

**背景。** 一个演示用的小项目里有一项“延迟检查”：量 6 次响应时间，超过 200 ms 的算超标。测量值是 `90, 120, 180, 240, 150, 120`。

**修复前。** 检查没有给出结果，只回了一句“计算失败”。这时候还不知道服务是快是慢，因为检查程序自己没跑通。

**修复后。** 同一份测量值、同一个检查任务再跑一次，得到“1 次超过 200 ms”，也就是 240 那一次。

**结论。** 上次失败是检查程序坏了，不是服务变慢。修好检查程序，不等于服务性能变好：那 1 次超标仍然在，是另一件要处理的事。

有两点容易看错：

- Observe 里有一段文字回答，不代表 Skill 执行成功。修复前那次的回答就是“计算失败”。
- 没有人批准的内容，不会写进 Eval，也就不会有评分。

## 两种体验方式

| | 在线演示 | 本地运行 |
| --- | --- | --- |
| 适合 | 想先看懂五个项目怎样配合 | 想在自己机器上把整条链路真正走一遍 |
| 需要准备 | 什么都不用 | 五个相邻仓库、Node.js 22 和已装好的依赖 |
| 数据来源 | 一份固定的样例数据 | 本机实际执行产生 |
| 入口 | [打开演示](./harness/index.html#/zh) | 往下看 |

只想理解原理，看演示就够了。下面的内容都是给本地运行准备的。

## 本地运行

### 第一步：准备环境

使用 Unix 环境、Node.js 22.13 及以上的 22.x、Git 和 tar。工作区路径要短，便于创建 Unix socket。

下面五个仓库要放在 `elpis` 的同级目录，并且已经有与锁文件匹配的可信 `node_modules`。Observe 还需要与当前 Node 版本匹配的 `better-sqlite3`。

| 仓库 | 版本 |
| --- | --- |
| `elpis-repomap` | `142de03` |
| `elpis-context` | `69ee03d` |
| `elpis-sandbox` | `f9f4520` |
| `elpis-observe` | `53907fc` |
| `elpis-eval` | `a968e5d` |

产品原仓保持只读。版本或依赖不齐时，在独立工作区准备对应版本的副本。

### 第二步：建一个实验室并自检

以下命令从 `elpis` 根目录开始，在同一个终端里逐行执行。提示 `Lab:` 时，输入 `init` 打印的实验室编号。

```bash
cd examples/harness-integration
node qa/lab.mjs init
printf 'Lab: '; read -r LAB
node qa/lab.mjs run "$LAB" cli.mjs doctor
```

| 命令 | 做什么 | 不会做什么 |
| --- | --- | --- |
| `init` | 核对相邻仓版本、锁文件和已有依赖，复制后端白名单并编译副本 | 不安装依赖、不启动默认开发脚本、不读取 `.env`、不连接现有服务 |
| `doctor` | 检查版本、锁摘要和模块是否就绪，失败时说明缺什么 | 不会回退到原仓 |

不要运行 `dev:vm`、`dev:live`、`test:linux`，不要操作容器或虚拟机。真实引擎需要另行授权。本地受控联动通过，不等于容器隔离已验证。

### 第三步：跑完整条链路

一共四条命令，中间停一次，等你审核。

```bash
node qa/lab.mjs run "$LAB" cli.mjs prepare
printf 'sessionId: '; read -r SESSION
node qa/lab.mjs run "$LAB" cli.mjs review "$SESSION"
```

1. **`prepare`**：固定住演示项目的代码快照，跑 RepoMap 和 Context 两端的分析，用 Sandbox 跑修复前后两版检查，把记录存进 Observe 并读回，然后停在“待审核”。此时还没有 Eval 报告。提示 `sessionId:` 时，输入 `prepare` 返回的 `sessionId` 值，不带引号。
2. **`review`**：展示两份回答、要交接的批次、来源和警告。请核对四件事：是同一个项目、是两次不同的运行、是同一个用例 `latency-01`、断言相同。然后分别输入 `approve` 或 `reject`。

只有两项都批准后，才执行下面两条命令。批准有效期为 30 分钟。拒绝后想重新考虑，或者批准过期了，重新运行 `review`。

```bash
node qa/lab.mjs run "$LAB" cli.mjs evaluate "$SESSION"
node qa/lab.mjs run "$LAB" cli.mjs inspect "$SESSION"
```

3. **`evaluate`**：只提交批准后没有变动过的预览批次。
4. **`inspect`**：读取本地保存的 Observe 来源和审核状态，并通过 Eval 接口重新读出两份报告和比较结果。

缺服务时，参考应用会失败并停下，不会自动切到在线演示。

### 第四步：读结果

先看 `inspect` 输出里的 `persisted`，应该是这样：

| 字段 | 预期值 | 意思 |
| --- | --- | --- |
| `beforeStatus` | `failed` | 修复前这次没通过 |
| `afterStatus` | `passed` | 修复后这次通过 |
| `valid` | 1 | 有 1 组可以比较 |
| `counts.fixed` | 1 | 其中 1 组是“修好了” |
| `counts.regression` | 0 | 没有变坏的 |
| `counts.incomparable` | 0 | 没有比不了的 |

想顺着结果往回查，用下面这些字段：

| 字段 | 含义 |
| --- | --- |
| `sessionId` | 本轮会话 |
| `index.snapshot.digest` | 冻结目标的字节指纹 |
| `index.repomap` | `reportId` 指向报告，`claimId` 指向依赖声明 |
| `index.context` | `reportId` 指向报告，`knowledgeId` 指向已接受约定 |
| `source.before`、`source.after` | 每版的 `appRunId`、`executionId`、`observeTraceId`、`evalRunId` |
| `index.observe.projectId`、`index.eval.projectId` | 两个产品各自的项目编号 |
| `review` | 审核状态、审核身份和有效期 |

可以自己手算核对：测量值 `90,120,180,240,150,120` 里，严格大于 200 ms 的有 1 次。边界情况 `0,199,200` 是 0 次，`200,201` 是 1 次。

还有一处容易误读：Observe 根运行状态为成功，只说明导入的记录完整。修复前的 Skill 步骤仍然带 `SKILL_ERROR`，回答是「计算失败」。受控步骤不会写成真实 `step.sandbox`。

### 第五步：清理

检查完毕后用 `clean` 清理本次会话。确认这个实验室的所有会话和进程都已结束，再由创建者用 `destroy` 移除整个实验室：

```bash
node qa/lab.mjs run "$LAB" cli.mjs clean "$SESSION"
node qa/lab.mjs destroy "$LAB"
```

只清理本轮可证明归属的目录和进程。不要删除共享依赖、用户文件或历史报告。

## 出问题时会怎样

| 情况 | 结果 |
| --- | --- |
| 证据不足、约定不一致、快照被改、引用越界或目标多出文件 | 应用在分派前阻断，Sandbox 请求次数保持为零 |
| 审核被拒绝、批准过期、预览被篡改或来源错配 | Eval 零写入 |
| 重复运行 `evaluate` | 保留已确认的报告 ID，不会盲目再建一份 |
| 缺少某个服务 | 失败并停下，不会切换到在线演示 |

## 名词解释

| 名词 | 意思 |
| --- | --- |
| 合成演示 | 数据是专门为演示准备的一份固定样例，不是在你机器上跑出来的 |
| Skill | Agent 可以调用的一个能力函数。这里是 `review_latency`，执行 `check_latency_budget` 这个操作 |
| 快照 | 某一时刻代码内容的指纹。两次结果对应同一个快照，才能放在一起比较 |
| 脱敏记录 | 去掉原始响应、密钥、用户路径等敏感内容之后的运行记录 |
| 预览批次 | Observe 整理好、准备交给 Eval 的一组记录。人批准之前只是预览 |
| 受控执行 | 用验收与教学专用的替代层执行，不是真实容器，不代表实机验证 |

## 独立使用

五个产品仍可独立使用。这里只提供可拆分的参考应用，不把它们绑成必装依赖。不启动整套参考应用时，可以单独打开各产品已有入口：

- [Elpis RepoMap](https://fsiaonma.github.io/elpis-repomap/)
- [Elpis Context](https://fsiaonma.github.io/elpis-context/)
- [Elpis Sandbox](https://fsiaonma.github.io/elpis-sandbox/)
- [Elpis Observe](https://fsiaonma.github.io/elpis-observe/)
- [Elpis Eval](https://fsiaonma.github.io/elpis-eval/)

这些链接指向各产品现有文档站，不表示本轮已经部署新页面。
