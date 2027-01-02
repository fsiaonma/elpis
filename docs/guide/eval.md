# Eval · 验证查到的数据和最终回答

`read-stock` 调用成功，工具返回了 `{ sku: 'A1', available: 7 }`，助手却只回答“已完成”。如果验收标准是“调用过工具”，这次会通过。用户问的是数量，所以还得检查回答。

## 修复后，核对用户真正要的答案

Eval 用独立标准比较可比的两次运行。先用 [Observe](#guide/observe.md) 找实际步骤与读取证据，拿不到已审核的预期时先停止判定。

## 交给编程助手

```text
只用已获准的测试材料，比较两个版本查询 A1 的结果。逐项核对授权范围、对象、完整字段和回答。给出失败原因及修复证据，不从实际输出生成预期，不代替审核人批准。
```

优先找“调用成功但业务失败”的样本。即使回答里有数字 7，多读对象或多返回字段也应判失败。

[查字段与排错](#guide/maintenance-reference.md#eval)

## 复现一次修复

在[库存示例](#guide/ai-maintenance.md)目录运行 `node agent.js`。预期包含两行结果。

```text
stock.read failed -> succeeded
stock.read answer-mismatch -> passed (fixed)
```

第一行比较**同一版本、两种权限**。第二行比较**两版实现、相同权限**。后者只选择获准读取的两次运行。不要把权限变化算成代码修复。

## 独立写下验收标准

下例来自[仓库示例验收脚本](https://github.com/fsiaonma/elpis/blob/main/examples/stock/agent.js)。它使用模拟身份和确定的库存数据，预期在执行前写好。

```js
const rule = {
  capabilityId: 'stock.read',
  skill: 'read-stock',
  expectedResult: { sku: 'A1', available: 7 },
  business: {
    target: 'A1',
    scope: 'member-1:north:read',
    answer: 'A1 库存 7',
  },
};
```

在已有回放任务里调用 `compareCapabilityRuns`。以下参数由你自己的受信服务端提供。

```js
const { compareCapabilityRuns } = require('@fsiaonma/elpis');
const report = compareCapabilityRuns({
  candidate, reviews: [review], rule, before, after, executions,
});
console.log(report.outcome, report.before?.verdict, report.after?.verdict);
```

- `candidate` 从反馈关联到原运行。`review` 由独立审核流程保存，审核决定要对应这一版标准。示例的模拟审批仅供离线复现。
- `before` 和 `after` 是两次获准读取的完整 Trace。检查运行 ID 与实现版本能否区分。
- `executions` 是数据访问层留下的实际取数记录。要能对应本次运行、业务 ID、目标对象、权限范围和部署版本。不能用查询请求、模型参数或标准答案代填。

## 读懂结果

| 结果 | 下一步 |
| --- | --- |
| `not-reviewed` | 缺少可接受的审核决定。重新核对候选及标准的版本。 |
| `incomparable` | 证据不足或两个版本无法比较。先检查 Trace、版本、取数记录和运行归属。 |
| `target-mismatch` / `scope-mismatch` | 核对实际读取的商品与授权范围。 |
| `result-mismatch` | 对照完整返回值。即使数量正确，多返回内部成本也应失败。 |
| `answer-mismatch` | 工具结果符合要求，最终回答与业务预期不符。 |
| `fixed` / `regression` | 两次运行可比，分别代表由失败到通过、由通过到失败。 |

这里只验证已审核的具体场景。自由文本、其他身份或不同商品仍需各自的判据。基础步骤断言和反馈回归见 [Trace 与 Eval](#ai/trace-eval.md)，运行证据来源见 [Observe](#guide/observe.md)。
