# Skill

Skill 是**写在业务仓库里、给 Agent 调用的函数**。框架把它转换为模型的 function tool：`name` 是函数名，`description` 告诉模型何时用，`inputSchema` 描述参数。

## 定义

这个例子取自[项目摘要](https://github.com/fsiaonma/elpis/blob/main/examples/project-query/app/skills/project-query.skill.ts)。服务端预先提供只允许查询当前用户可见项目的函数。模型只负责提出项目键。直接复制 Skill 文件还不能取得查询权限，需要按下文接入服务端。

```ts
// app/skills/project-query.skill.ts
import { CapabilityError, type SkillDefinition } from '@fsiaonma/elpis/nest';

const skill: SkillDefinition = {
  name: 'project-query',
  description: '按项目键查询可见项目的摘要',
  // 仅回填经过字段筛选的项目摘要，避免默认压缩再次截短描述。
  result: { compact: false },
  inputSchema: {
    type: 'object', properties: { projKey: { type: 'string' } }, required: ['projKey'],
  },
  async execute(input, ctx) {
    const query = ctx.context?.queryProject;
    if (typeof query !== 'function') throw new CapabilityError('CAPABILITY_FORBIDDEN');
    return query((input as { projKey?: unknown } | null)?.projKey);
  },
};

export default skill;
```

| 字段 | 说明 |
| --- | --- |
| `name` | 唯一名称，Agent 的 `skills` 中引用 |
| `description` | 给模型看的用途说明，直接影响调用准确率 |
| `inputSchema` | JSON Schema，模型据此生成参数 |
| `execute(input, ctx)` | 执行函数，返回值会序列化后回填给模型 |
| `result` | 可选。结果回填给模型前的处理方式，见 [结果回填规则](#ai/tool.md) |

## 运行上下文 ctx

`execute` 的第二个参数是本次运行的上下文。

| 字段 | 说明 |
| --- | --- |
| `ctx.runId` | 本次运行的 id，可用来关联 Trace。被委派的 Agent 里是子运行的 id |
| `ctx.agentName` | 正在调用这个 Skill 的 Agent |
| `ctx.context` | 服务端调用 `run(agent, input, { context })` 时提供的对象。内置 HTTP 运行可从应用的 `ai.access` 策略获得 `context` |
| `ctx.signal` | 调用方传了取消信号时才有，耗时操作可以据此提前结束 |

将登录身份和权限留在服务端。不要把浏览器提交的对象直接当成 `ctx.context`。示例里如果没有服务端传入的 `queryProject`，即使模型给了用户 ID 和项目键，也只会得到拒绝。详见 [AI HTTP 与服务端调用](#ai/api.md)。

## 注册规则

- `app/skills/**/*.skill.ts` → `dist/skills/**/*.skill.js`
- `export default` 定义对象
- 在 Agent 的 `skills` 数组中声明后才会对该 Agent 可见

同名 Skill 或 Agent 按原扫描顺序取最后一个，同时告警并给出两份文件的相对位置。请清理旧构建文件和重名定义。同一个 Agent 同时列出同名 Skill 和 Tool 时只向模型提供 Skill，缺少该 Skill 时也不会改调 Tool。不同 Agent 可分别使用这两个名字。

## 错误处理

分派器把 `execute` 抛出的异常记为 `SKILL_ERROR`，运行可继续处理失败结果。不要把内部异常、令牌或原始记录写进报错。示例使用固定的业务错误码。核查失败时看服务端的实际步骤，不能只看助手是否回答了“已完成”。

## 在 Skill 中访问业务能力

Skill 文件由扫描器加载，不能直接通过构造函数注入 Nest 服务。需要与 Controller 共用授权和返回字段时，选用与应用结构匹配的方式。

- **已有 Nest Service**。按 [Core 的项目摘要示例](#guide/core.md#接入-controller-和-service)，在认证后调用 `projectQuery.agentContext(userId)`。把返回对象作为本次运行的 `context`，或由 `ai.access` 在该请求的策略中提供。上面的 Skill 调用 `queryProject(projKey)`，Service 在同一个绑定里判断该用户能否读这个项目。`compact: false` 只控制回填时的压缩，字段须在返回前筛选。
- **已有普通业务模块**。可直接导入该模块，像[库存示例](#guide/core.md#对照两个入口)一样调用 `stock.invoke(input, caller)`。从受信上下文取调用者，在实际读取处用 `ctx.runId` 关联访问记录。
- **需要注入多个服务来组织工具**。也可以在 Nest Service 里[注册 Tool](#ai/tool.md)，沿用应用的授权和取数规则。

**注册、标记和执行分别核实**。上面的项目摘要 Skill 已复用 Service，但没有填写 `capability`。即使名称已注册，核验时仍可能看到 `unmarked`。库存示例给 `read-stock` 加了 `capability: { definition: stock.definition, revision: 'inventory-v1' }`，并在声明的 `skills` 中列出同名 Skill。标记供[装配核验](#guide/capability-reference.md#在应用内核对-skill)和分派记录使用，不负责调用 `invoke`、授予权限或补写旧记录。

## Skill 还是 Tool？

| | Skill | Tool（自定义注册） |
| --- | --- | --- |
| 写在哪里 | `app/skills/*.skill.ts` | Nest Service 中 `register()` |
| 依赖注入 | 不支持 | 支持（DB、ConfigService、其他 Service） |
| 注册方式 | 自动扫描 | 启动钩子中手动注册 |
| Agent 声明 | `skills: []` | `tools: []` |
| 适合 | 无状态、独立的能力 | 依赖业务服务的能力、包装 MCP 工具 |

## 设计建议

- 一个 Skill 只做一件事，名字用动词短语：`project-query`、`match-rank`
- `description` 写清「什么时候用」和「返回什么」
- 参数尽量少且类型明确，必要字段放进 `required`
- 返回结构化 JSON，去掉模型用不上的字段，节省 token
