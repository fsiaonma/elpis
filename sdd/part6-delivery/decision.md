# VD-17 · Part 6 阶段复核

> **首轮历史记录，截止 `1475dad`。** Code Review 后 VD-04、05、08、14、17 已重开。下文的计数、验收范围和归档仅对应首轮。当前状态见[任务板](tasks.md)，下一次复核按[修订规格](spec.md)的 AC-18 执行。

2026-12-30 · dev-delivery · [任务板](tasks.md) · [验收条件](spec.md) · [实施顺序](plan.md)

**保留候选，暂缓发布和扩大默认能力。** 规划提交 `124a8bb`。复核其余 21 项，6 项取得任务级通过证据，15 项待验。VD-17 的结论是暂缓。完成本次复核后，任务板合计 7 项通过、15 项待验。工程测试数量不能换算为三个产品目标的完成度。

## 三个决策

| 目标 | 当前结论 | 保留与缩减 | 何时复评 |
| --- | --- | --- | --- |
| G1 · Coding Agent 第一使用者 | 独立应用中能够找出服务成功但回答错误的反例。尚未观察新会话能否主动完成全过程。 | 保留按需调用的排查、检查和交接接口。暂不自动改写声明或开启开发服务。 | 开放 A/B 自然发现和固定候选 20 个位置，补足跨会话、实际维护时间、授权反馈和跨工具结果后按 AC-01～05、09、11～13 重判。 |
| G2 · 万级 Stars 与真实采用 | 起点 635 Stars，DX-26 已留独立试用记录 0/5。没有可计算的复用率。 | 保留[45 秒双语演示](../../docs/stock-demo.html)和正式包步骤。优先验证陌生人首次接入，推迟大规模传播。 | 获准招募后锁定首五人，分别满 14 天复访。2027-01-29、02-28、03-30 按 UTC 采集，外部案例须有公开许可与非作者复跑。 |
| G3 · 更强模型放大框架收益 | 应用模型回放机制能发现退化。开发模型的增益方向与真实应用升级效果均未知。 | 保留固定模型反例与可撤回的变更建议。暂缓默认启用、自动合并及模型切换。 | 分别取得 96 个开发模型位置、至少 12 对授权历史场景、两批真实反馈和 20 轮连续变更。负向实验结论仍须留存。 |

## 逐项对照

以下表格按 AC 汇总。每项 VD 的首次失败、复验命令、跳过原因及范围见[执行记录](tasks.md#后续执行记录)。每次应用回放都须重新核对数据权限，留出题与真实反馈不得混用。

| 验收 | 对应任务 | 证据和缺口 |
| --- | --- | --- |
| AC-01 | VD-01、02 | [历史复算](lab/baseline.cjs)与归档回退完成。自然发现仍缺 A、B 各一个无预装会话。 |
| AC-02 | VD-03 | [Web 与 Agent 变更](../../test/delivery/checks.test.js)均覆盖四类缺口。人工维护时间未采。 |
| AC-03 | VD-04 | [运行证据](../../test/delivery/run.test.js)、[实际 HTTP](../../test/delivery/inspect.test.js)及[真实 Job](../../test/delivery/acceptance.test.js)通过。 |
| AC-04 | VD-05、06 | 查到 7 答 39 被检出。[修复判据](../../test/delivery/repair.test.js)使用合成审核，尚缺真实获准修复记录。 |
| AC-05 | VD-07 | [独立评分](lab/attempts.cjs)固定原始分母及同序来源。真实试验未启动，未报 0% 成功率。 |
| AC-06 | VD-08 | 正式包 3.0.0 两个临时应用复跑。静态页面 320 和 1280 px 可读，官网未部署。 |
| AC-07 | VD-09、10 | [锁定样本](lab/cohort.cjs)和[复访](lab/reuse.cjs)可复算，参与及联络许可缺失。 |
| AC-08 | VD-01、16 | [增长读数](lab/growth.cjs)只录起点和来源，未到期不插值。 |
| AC-09 | VD-11、12、13 | [预约](lab/booking.cjs)七例通过。[连续维护](lab/sequence.cjs)与[跨工具](lab/handoff.cjs)只核验了判据。 |
| AC-10 | VD-14、15 | [实验矩阵](lab/design.cjs)及[配对分析](lab/study.cjs)通过合成反例。缺独立排序、版本、采样与实际预算。 |
| AC-11 | VD-18 | [排障](../../app/delivery/inspect.ts)覆盖四类故障与阻塞。项目自行接入只读工具，无独立助手发现成绩。 |
| AC-12 | VD-19 | [差异扫描](../../app/delivery/discover.ts)覆盖六类变化，未测人工节省。只消费获准文件及绑定视图。 |
| AC-13 | VD-20 | [知识交接](../../app/delivery/knowledge.ts)通过身份与版本组合。无新会话交接记录，派生材料删除仍由应用负责。 |
| AC-14 | VD-21 | [模型对照](../../app/delivery/replay.ts)发现三类注入错误。只验证受控回放，实际费用与质量未知。 |
| AC-15 | VD-22 | [反馈分流](../../app/delivery/feedback.ts)与复发撤回建议已演练，无真实批次、授权变更或线上效果。 |

## 工程复验与版本边界

- Node 22.22.0、npm 10.9.4、Chrome 159。初次沙箱阻止本地监听，获准在本机复测。原工作区 `npm test` 493 项通过。最终 `npm run build` 和 `npm test` 536 项通过，含 43 项新增检查。`node dist/cli.js capability snapshot --check` 返回 matched。Vite 仍有大文件提示。
- VD-07 首次封存 `99409af` 的归档（`sha512-Q6ye6WsJizAOEKSYgfTfpyUze2KDRjNPaNzRXQIMlj3XKf3iwqQPNMxRF4NtfwN8fmIfeh3Y5yUOqbCNmt7yJg==`）。复核中发现缺少执行终态仍返回 observed、缺失费用显示零，先复现 3 项失败，再分别改为 unknown、null，补充[随包指南](../../DEVELOPMENT.md)。新归档单独复验。两个版本均未发起正式开发模型试验。
- 最终归档仍为本地同号候选，完整性 `sha512-J8hw/ys3AkCjPV/rLroIyhbPcRVy+0rLB0U+R8tKeU05ymafKc9WDVwVGyyKtuXqCbGuNW1my6q26yJ+GzWZOA==`。以包内源文件和锁文件复核，禁止按版本号替代。未发布 npm、未部署官网、未调用付费模型或联系外部人员。
- `lab/consumer.cjs` 校验锁和完整性后在空应用复跑 20 项，包含真实回环 HTTP 与固定模型 Job。测试工具使用主仓 Mocha 和 supertest。三个入口独立进程核对，Core 不加载新增交付模块。Chrome 复验员工、简历、推荐和排错，缺失证据返回不可比。升级验证从 2.2.0 到候选，再恢复原锁续用历史会话。正式 3.0.0 的回退另见 VD-02。
- 若退回旧版，先停止新接口调用、隔离应用侧审核与历史数据、恢复原隐私策略及配置，按原锁 `npm ci` 重建。重新核对授权、Trace 留存、读写与通知计数。禁止将原始日志写入本仓。

从已按锁安装的主仓复核，`ARCHIVE` 指向单独审核的本地归档。脚本拒绝不同完整性的实验输入。归档因环境或重建而变化须重新登记，保留原批次。

```sh
npm run build
npm test
node sdd/part6-delivery/lab/decision.cjs
node sdd/part6-delivery/lab/consumer.cjs "$ARCHIVE"
npm run verify:coding-agent -- "$ARCHIVE" all skill
npm run verify:release -- "$ARCHIVE"
```

开发时的接口与验收边界见[随包开发指南](../../DEVELOPMENT.md)。实验数据只在审批后的本地目录保存。对照脚本接收脱敏 JSON，字段及反例参见[配套测试](../../test/delivery)。脚本只做账目与判据核对，真实参与、身份授权和独立评审需另行取证。
