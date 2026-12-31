# VD-03A · 应用接入复核

[任务板](tasks.md) · [安装复验](lab/consumer.cjs) · [模板验收](../../test/delivery/workflow.test.js)

基线 `1475dad`。候选归档 `sha512-rsXXcHdi4vAZKto2Y8i5KAqpbnhcsgIUocc8KtLcMEJdzEVuYBgJM7OhXRNKmJIUjjtapBuTqfaVeXfNNHAD6Q==`。复核的是本地预览的服务端示例。安装包和主仓都没有新增默认运行服务。

| 应用操作 | 现有接口与调用方 | 保留边界 |
| --- | --- | --- |
| 发现 | [模板运行器](../../starter/delivery.cjs)使用 planCapabilityChecks、discoverDeliveryChanges | 复用现有声明、授权目录与 RepoMap。只报告候选，缺装配保留缺口。 |
| 排查 | 模板调用 createDeliveryInspector，内部使用 readDeliveryRun | 服务端绑定权限与执行证据。应用自己决定身份。无历史回执不能验证最终写入。 |
| 验证 | 运行器调用 assessDelivery，[库存 Job](../../examples/stock/agent.js)复用 confirmDeliveryRepair | 已审核预期与实际执行分开。旧调用缺审核记录时停止，回归需相邻对象与拒绝对照。 |
| 交接与改进 | 运行器用 readDeliveryKnowledge 引用 SDD。replayDeliveryModels、triageDeliveryFeedback、reviewDeliveryChange 在[隔离对照](../../test/delivery/feedback.test.js)联用 | 后三项没有真实应用调用证据，仅保留可选服务端接口。历史场景、预算、审批和复发处理由应用控制，默认不启用。 |

九个模块共十个函数，保留原公开入口与类型。新项目的 delivery.cjs 只包含示例范围、独立预期和一次运行调用。发现、授权检查、报告转换留在包内，项目不再复制整份运行器。无专属 Skill 与显式安装四个 Skill 都运行相同的命令。模板不引用本仓 lab 代码。

| 同题比较 | 首轮模板 | 当前模板 |
| --- | --- | --- |
| Web 签名请求误拒 | 能跑服务检查，须自行启动和检查 HTTP。没有本轮判定入口 | 审核快照和脚本后运行一次 npm run delivery，核验无签名、Mina 与 Ada。页面另验 |
| Agent 库存错误 | 有独立库存检查，无法从项目直接运行交付判定 | 同一入口运行固定模型 Job 并核对授权、读取、分派和最终回答 |
| 用户额外适配与重复填报 | 完成同等判定的适配和人工耗时未测 | 两个起步模板均未手写适配或重复录入。四条故障路径无漏检。自有业务另测 |

未取得人工计时，不能计算节省比例。切回正式包前先恢复对应应用脚本和锁，停止候选专有调用，保留旧审核记录。不同归档需另开批次。
