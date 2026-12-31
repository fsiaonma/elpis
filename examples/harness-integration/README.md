# Harness integration example

> **2.2 historical example.** The 3.0 development branch supports [local analysis in Elpis](../../sdd/part5-ai-engineering/release/v3-05a.md) without these sibling projects.
>
> **2.2 历史联动示例。** 独立项目已停止维护。Elpis 3.0 请使用[单项目取证流程](../../sdd/part5-ai-engineering/release/v3-05a.md)，无需下文的同级项目。

English | [简体中文](#简体中文)

This reference app walks one synthetic latency project through RepoMap, Context, a controlled Sandbox run, Observe, human review and Eval. It does not add a sixth platform, and it does not make the five products required dependencies of the Elpis runtime.

The [interactive demo](https://fsiaonma.github.io/elpis/harness/index.html#/en) uses a fixed synthetic sample. It is not a local run.

## Prepare

Use a short Unix checkout path, Node.js 22.13+ in the 22.x line, Git and tar. These five repositories must be siblings of `elpis`, with trusted, lock-matched `node_modules` already available (including Observe's native SQLite binding for your Node version):

- `elpis-repomap@142de03`, `elpis-context@69ee03d`, `elpis-sandbox@f9f4520`
- `elpis-observe@53907fc`, `elpis-eval@a968e5d`

Keep the originals read-only. If a version or dependency is missing, prepare separate matching checkouts in a clean workspace. From `elpis/examples/harness-integration`, run these commands one at a time in the same terminal. Enter the value printed after `Lab:` when prompted.

```bash
node qa/lab.mjs init
printf 'Lab: '; read -r LAB
node qa/lab.mjs run "$LAB" cli.mjs doctor
```

`init` copies approved backend files into `elpis/outputs/<lab>/`, reuses lock-matched dependencies and compiles those copies. It does not install packages, start product dev servers, read `.env` files or touch containers.

## Shortest path

```bash
node qa/lab.mjs run "$LAB" cli.mjs prepare
printf 'sessionId: '; read -r SESSION
node qa/lab.mjs run "$LAB" cli.mjs review "$SESSION"
```

Enter the `sessionId` from `prepare`, without quotes. No Eval report exists yet. In `review`, check each output, batch, origin and warning, then type `approve` or `reject` for each version. Automated decisions are allowed only for explicitly marked synthetic tests; they are not a human signature. Run `evaluate` only if both batches were approved within the last 30 minutes. To reconsider a rejection or renew an expired approval, run `review` again.

```bash
node qa/lab.mjs run "$LAB" cli.mjs evaluate "$SESSION"
node qa/lab.mjs run "$LAB" cli.mjs inspect "$SESSION"
```

The before run fails with `SANDBOX_INVALID_SERIES` and answers `计算失败`. The after run succeeds and answers `1 次超过 200 ms`, while one of six measurements is still over 200 ms.

`inspect` links the two runs to their evidence and saved reports. Check `persisted.beforeStatus` (`failed`), `persisted.afterStatus` (`passed`) and `persisted.counts.fixed` (`1`). The controlled engine does not verify real container isolation.

When finished, remove the session. Destroy the lab only after all its sessions and processes have stopped.

```bash
node qa/lab.mjs run "$LAB" cli.mjs clean "$SESSION"
node qa/lab.mjs destroy "$LAB"
```

## 简体中文

这个参考应用用同一个合成项目，把 RepoMap、Context、受控 Sandbox、Observe、人工审核和 Eval 串起来。它不新增平台，也不把五个产品变成框架运行时依赖。

[交互 Demo](https://fsiaonma.github.io/elpis/harness/index.html#/zh) 是合成演示，不是本机运行。

按上方版本准备五个相邻仓库及锁定依赖，在同一终端逐行运行命令。按提示输入 `init` 返回的实验室编号、`prepare` 返回的 `sessionId`。`review` 要逐项批准或拒绝；两项都批准后，30 分钟内可执行 `evaluate`。修复前回答「计算失败」，修复后回答「1 次超过 200 ms」，且 6 次测量里仍有 1 次超标。

受控执行只用于验收与教学，不代表实机容器验证。完整说明见文档站[五项目联动](../../docs/guide/harness-integration.md)。
