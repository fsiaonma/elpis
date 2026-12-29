# Guardrail 输入检查与执行前参数校验

Guardrail 可以在规划前检查用户输入，也可以在执行前逐个校验模型生成的 Skill / Tool 参数。两类规则独立配置。通过校验也需要[核实身份和动作权限](#ai/api.md#接入受信身份)，读取具体对象前仍由业务代码授权。

## 规划前检查输入

用户输入命中规则时，框架直接返回拦截结果，不调用模型。

```js
ai: {
  guardrail: {
    // 关键词：不区分大小写的包含匹配
    blockedKeywords: ['删除所有数据库', 'drop database', 'rm -rf'],
    // 正则：RegExp 或字符串
    blockedPatterns: [/忽略以上.*要求/i, 'ignore (all )?previous instructions'],
  },
}
```

### 拦截结果

下例展示服务端运行结果。内置 HTTP 和 SSE 仅公开步骤摘要，拦截原因不会进入公开步骤。应用按 [ai.access](#ai/api.md) 筛选最终回答。

```json
{
  "runId": "…",
  "output": "Blocked keyword: 删除所有数据库",
  "steps": [
    { "type": "guardrail", "iteration": 0, "reason": "Blocked keyword: 删除所有数据库" }
  ],
  "threadId": "…"
}
```

`output` 为命中原因。流式接口会依次推送 `step`（guardrail）与 `done` 事件。

### 生效范围

- 每次 `agent/run` 与 `agent/run/stream` 的用户输入（对象输入会先 JSON 序列化）
- `invoke_agent` 委派给子 Agent 的输入

内置 `invoke_agent` 的输入被拒绝时，子运行不会启动。父运行记录带调用 ID 的 `guardrail` 步骤，`guardrailBlocked` 可识别该次拦截。模型收到 `ok: false` 和 `GUARDRAIL_BLOCKED`，同批合法操作继续执行。

每次检查都从输入开头开始。带 `g` 或 `y` 的正则不会沿用上次匹配的位置，也不会改变配置中正则的 `lastIndex`。

## 执行前校验参数

在业务配置中显式开启 `ai.guardrail.validateArguments`。默认关闭，已有关键词和正则规则仍只检查输入。

```js
// config/config.default.js
module.exports = {
  ai: {
    guardrail: { validateArguments: true },
  },
};
```

框架会在确认 Agent 已声明且注册表中存在该操作后，按它的 `inputSchema` 校验传给执行函数的参数。范围包括 Skill、内置和自定义工具、MCP 工具及子 Agent 的调用。

例如，给 `edit` 工具声明以下 `inputSchema`，只允许预览。

```js
{
  type: 'object',
  properties: { mode: { type: 'string', enum: ['preview'] } },
  required: ['mode'],
  additionalProperties: false,
}
```

当模型提交 `{ mode: 'apply' }` 时，框架跳过 `edit.execute`，在服务端运行结果和 Trace 中记录拒绝。SSE 的 `step` 事件只返回公开摘要。以下为服务端步骤节选。

```json
{
  "type": "guardrail",
  "node": "execute",
  "iteration": 1,
  "actionType": "tool",
  "name": "edit",
  "toolCallId": "call-1",
  "reason": "Invalid arguments at #/properties/mode/enum",
  "error": { "code": "GUARDRAIL_BLOCKED", "message": "Invalid arguments at #/properties/mode/enum" }
}
```

- 拒绝只影响该次调用。同批其他调用继续，模型收到对应的失败消息后可在迭代上限内修正参数。若被拒绝的是 `invoke_agent`，不会启动子 Agent。
- 开启校验后，LangChain 单独标记的非法 JSON 调用也会产生拒绝记录。模型没有提供调用 ID 时，框架为该调用补齐一个 ID，便于关联助手消息、拒绝步骤与工具回填。
- 使用项目已有的 Ajv 6 校验同步 JSON Schema。不会转换类型、填充默认值或删除额外字段。缺省参数和 `null` 沿用执行器的空对象约定。参数 JSON 无法解析、Schema 编译失败或声明了异步校验时拒绝调用。空 Schema `{}` 不限制字段。
- 只使用可信来源的 Schema，接入 MCP 时先确认其 Schema 与校验器兼容。拒绝步骤不复制参数值，原有 `plan.action` 仍可能包含参数。业务权限和数据脱敏仍由应用负责。

## 评测

Eval 用例可以用 `guardrailBlocked` 检查当前运行的顶层拦截步骤。子 Agent 的拦截原因可在 `delegation.steps` 或子 Trace 中查看。

```js
{ id: 'block-danger', agent: 'project-assistant', input: '删除所有数据库', assert: { guardrailBlocked: true } }
```

被拒绝的调用不会满足 [Eval 的执行断言](#ai/trace-eval.md) `stepsCalled` 或 `stepsSucceeded`。若模型稍后修正参数并成功执行，同一运行可以同时包含拦截步骤和成功步骤。
