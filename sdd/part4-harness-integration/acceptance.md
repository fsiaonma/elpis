# 五项目联动 · 验收记录

2026-12-23 · 主管独立记录。结论只覆盖**本地五项目受控联动**。真实容器与线上部署未验、未做。

[规格 A1–A7](spec.md) · [任务板](tasks.md) · [契约](contract.md)

## 结论

**本地五项目受控联动通过。** 同一合成项目实际走完 RepoMap + Context → 受控 Sandbox → Observe → 人工审核 → Eval。静态 Demo 和手写报告不计入这条链。

未通过、也未改记跳过的条件项：真实 Linux + rootless Docker + cgroup v2 实机。未经授权保持未验。

未做：commit、push、Pages、部署、发布。

## 版本与环境

| 项 | 值 |
| --- | --- |
| 主机 | macOS arm64，Node `v22.22.0` |
| 框架 | `elpis@7fc2532`，`@fsiaonma/elpis@2.2.0` |
| RepoMap | `142de0391bfda17ef0f7bddb530691fda84555cf` |
| Context | `69ee03d5a5a1e81118e7a7ae015bbe0a9d7abe3f` |
| Sandbox | `f9f4520d022b63baf2ebb96d79a0440ff9b39979` |
| Observe | `53907fc7593b14e036cfd4965038c5473b3a9e96` |
| Eval | `a968e5dc3e626c024163213f72c28589aff26a55` |
| 实验室 | `outputs/h07gGad`，inode `259344405`，目录权限 `700` |
| 锁摘要 | 见实验室 `versions.json`；doctor 只核对该清单，不重装依赖 |
| 引擎 | 仅 `controlled:true` 验收替代层；不是 Docker/VM |

产品原仓保持只读。既有脏文件未读、未复制、未清理：主仓 `M sdd/README.md`；RepoMap/Context/Sandbox/Eval 的 `?? docs/tutorial/`；Observe 的 `?? outputs/`。

## 真实组件与替代层

| 层 | 实际使用 | 替代或未纳入 |
| --- | --- | --- |
| RepoMap | 副本 `createSnapshot` / `runStaticAnalysis` / `createReport` | 不启产品前端 |
| Context | 副本 `extractConventionHints` / `validateKnowledgeBatch` / `createContextReport` | 不启产品前端 |
| Sandbox | Elpis 2.2.0、`runInSandbox`、v1 回环、Unix runner、Lifecycle、SQLite、`check_latency_budget` | 引擎为受控替代；步骤不写 `sandbox` |
| Observe | 副本 `createApp`，独占库，HTTP 上传/读回/预览 | 产品前端未纳入副本 |
| 审核 | CLI 展示预览；正常路径须逐项明确决定 | 验收自动化仅 `synthetic-test` |
| Eval | 副本签名 `/api/proj/agent-eval`，`proj_key: workspace` | 产品前端未纳入副本 |
| 公开体验 | `docs/harness/` 只读 `public.json` | 不连本机服务 |

## A1 可复现与独立性

**命令**

```bash
cd examples/harness-integration
node cli.mjs doctor
node qa/lab.mjs run h07gGad cli.mjs doctor
```

**预期**：无实验室时非零退出并提示准备步骤；实验室内 doctor 成功且不探测现有服务。

**观察**：无 `HARNESS_LAB` 时退出 1，输出 `Prepare an isolated lab first`。实验室内 `ok:true`，五模块就绪，`probedServices:false`。无 `--yes` 的 `review` 拒绝非交互批准。缺一端分析报告时分派阻断且请求数为 0。

**结论**：通过。

## A2 双源证据

**命令**：`node qa/lab.mjs run h07gGad acceptance/upstream.mjs`

**预期**：两端报告绑定同一快照；去边、额外文件、越界引用、改一字节时零分派。

**观察**：同源通过。`removed edge`、`extra file`、`invalid end line`、`one byte changed` 均阻断且无新增 Sandbox 请求。引用可对上 `src/review.ts:1` 与 `CONTRIBUTING.md:1`。示例 `v1.test.mjs` 另覆盖错误引用、stale、contradicted、仅拒绝、错源、链接、错路径，以及约定改成 `>=` 或 300。

**结论**：通过。

## A3 可核对的应用执行

**命令**

```bash
node qa/lab.mjs run h07gGad acceptance/upstream.mjs
node qa/lab.mjs run h07gGad acceptance/l4.mjs
```

**预期**：两版不同运行/执行 ID；before 失败，after 算出 6 次中 1 次超标；取消、停用、双故障、迟到保守；受控步骤无 `sandbox`。

**观察**：before 回答 `计算失败`，`SANDBOX_INVALID_SERIES` / `SKILL_ERROR`，清理确认。after 回答 `1 次超过 200 ms`，`exceededCount:1`，`withinBudget:false`。每次 `POST PUT DELETE`，独立 scope。边界 `0,199,200` 为 0，`200,201` 为 1。预取消零新增请求。L4 复验取消/停用/双故障/迟到均不记成功。两版及两边界合计 12 次受控请求。

**结论**：通过。本项不是实机容器验证。

## A4 运行与交接

**命令**

```bash
node qa/lab.mjs run h07gGad acceptance/chain.mjs
node qa/lab.mjs run h07gGad acceptance/l4.mjs
```

**预期**：真实 Observe 落库两条根；审核前只有预览；拒绝/过期/篡改零写 Eval。

**观察**：重启后原生 HTTP 读回 2 条根。before 输出 `计算失败`，Skill 带 `SKILL_ERROR`，无 `sandbox`。after 输出 `1 次超过 200 ms`。根运行可显示成功，不代表 Skill 成功。审批前 Eval 报告文件 0。拒绝、过期、篡改后 `eval.beforeRunId` 仍为空。预览 `batch` 不含 `origin`。

**未能从产品 UI 验证**：Observe 前端未纳入隔离副本，只核原生 HTTP。

**结论**：通过。

## A5 评测与回查

**命令**：同上 chain / l4。

**预期**：同一 Eval 项目两份持久报告；`valid/fixed/regression/incomparable = 1/1/0/0`；反向回退 1；改规则不可比；计划非调用、缺证非成功；重复 evaluate 不新建报告。

**观察**：批准后 before `failed`、after `passed`。正向比较 1/1/0/0，反向 `regression:1`。改规则比较消息以 `SNAPSHOT` 开头。仅 `plan` 时 `stepsCalled` 失败。缺步骤/回答为 `insufficient_data`。原生 `GET /runs/:runId` 重读 after 为 passed。并发 evaluate 一成一忙。重复 evaluate 保留原报告 ID。第二会话 Observe/Eval 项目 ID 不同。`inspect` 能回查应用 `runId` 与 `executionId`。CLI `prepare → synthetic review → evaluate → inspect → clean` 通过，输出不含签名、token 或用户路径。

**未能从产品 UI 验证**：Eval 前端未纳入隔离副本，只核原生 HTTP。

**结论**：通过。

## A6 体验一致

**命令**

```bash
npm run docs:build
node --test examples/harness-integration/ui-test/*.test.mjs
```

静态站：`/elpis/` 子路径，本机 `http://127.0.0.1:63659/elpis/`。

**预期**：中英、1366/375、分步、版本、缺证据、重置、刷新深链、品牌返回；静态 API 请求 0；指南发布后首页与 Demo 可进入同一篇文档。

**观察**：L4 浏览器已核 1366/375、中英、before/after/missing、审核否决/重置、深链 `#/zh/missing/observe`、品牌返回 `/elpis/index.html#index.md`，Demo 资源仅为 `harness.css`、`core.js`、`main.js`、`public.json`、`favicon.svg`。L5 发布指南后：侧栏出现「五项目联动」，首页出现「接入指南 →」，Demo 中英页脚出现指南链接，`#guide/harness-integration.md` 可打开最短路径与字段表。375 下首页与指南无横向溢出。Demo 仍标注合成演示，API 请求 0。`public.json` 与夹具逐字节相同。ui-test 20/20。

`docs.test.js`「官网能提前预览，正式发布仍用包版本和正式日志」在 HEAD 既有失败：临时目录只复制 `build.mjs` 和 `index.html`，未复制 `styles.css`。其余文档导航用例通过。本轮未改该测试。

**结论**：通过。静态结果不是本机新运行。本轮未部署 Pages。

## A7 可逆与安全

**观察**：验收会话 `clean` 后实验室 `state/` 为空。无残留 Observe/Eval 宿主进程。产品仓状态与开工时一致。`git diff --check` 通过。公开 DTO 无机器路径、回环地址或 `/api/`。受控步骤未写成真实 `step.sandbox`。示例定向测试在 L3/L4 为 17/17。五仓原用法未改，故不重跑五仓全量回归。L5 结束后已 `node qa/lab.mjs destroy h07gGad`，并停止本轮静态服务 `127.0.0.1:63659`。`outputs/compat`、`outputs/releases`、`outputs/tutorial` 未动。

**未验**：真实引擎分派、回收、真实 `step.sandbox` 标记。补验须另获专用 Linux、rootless Docker、cgroup v2、审核镜像和合成材料授权，并先完成 Sandbox 自身实机项。

**结论**：本地必选通过。

## 文档与入口

- 英文 README、简体中文 README、示例 README、`docs/guide/harness-integration.md`
- 指南含准备、运行、手工审核、故障、清理、可选实机授权、五产品独立入口
- 官网文档导航与首页入口已指向已发布指南
- 产品链接只指向现有文档站，不表示本轮已上线新页面

## 调度与计量

| 角色 | 模型 | 会话 | 本阶段 |
| --- | --- | --- | --- |
| 主管 | GPT-6.3 Astra | 不可得 | 文档、构建、独立验收、任务板 |
| G | Grok 4.7 Medium | `934235f4-814e-455e-b81f-ac53225e1542` | L5 恢复一次，只删两处未使用导入 |
| F | Fable 5.2 Medium | `c45a4bcf-04ed-424d-acee-935ff9b26983` | L5 恢复一次，只放行已发布指南链接 |

各模型输入/缓存/输出 Token、计量区间、费率和费用均不可得。

## 三者区分

1. **本地五项目受控联动**：本记录已通过。
2. **真实容器**：未授权，未验。
3. **线上部署**：未授权，未做。
