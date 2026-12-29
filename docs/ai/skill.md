# Skill

Skill 是**写在业务仓库里、给 Agent 调用的函数**。框架把它转换为模型的 function tool：`name` 是函数名，`description` 告诉模型何时用，`inputSchema` 描述参数。

## 定义

```ts
// app/skills/project-query.skill.ts
import type { SkillContext, SkillDefinition } from '@fsiaonma/elpis';

const projectQuery: SkillDefinition = {
  name: 'project-query',
  description: '按 projKey 查询项目配置，返回项目名称、描述与首页',
  inputSchema: {
    type: 'object',
    properties: {
      projKey: { type: 'string', description: '项目标识，例如 main、branch' },
    },
    required: ['projKey'],
  },
  async execute(input: unknown, _ctx: SkillContext) {
    const { projKey } = input as { projKey: string };
    if (!projKey) throw new Error('projKey 不能为空');

    const project = await findProject(projKey);
    if (!project) throw new Error(`项目不存在: ${projKey}`);

    // 返回给模型的内容尽量精简
    const { key, name, desc, homePage } = project;
    return { key, name, desc, homePage };
  },
};

export default projectQuery;
```

| 字段 | 说明 |
| --- | --- |
| `name` | 唯一名称，Agent 的 `skills` 中引用 |
| `description` | 给模型看的用途说明，直接影响调用准确率 |
| `inputSchema` | JSON Schema，模型据此生成参数 |
| `execute(input, ctx)` | 执行函数，返回值会序列化后回填给模型 |
| `result` | 可选。结果回填给模型前的处理方式，见 [结果回填规则](#ai/tool.md) |

## 运行上下文 ctx

`execute` 的第二个参数是本次运行的上下文：

| 字段 | 说明 |
| --- | --- |
| `ctx.runId` | 本次运行的 id，可用来关联 Trace。被委派的 Agent 里是子运行的 id |
| `ctx.agentName` | 正在调用这个 Skill 的 Agent |
| `ctx.context` | 调用方通过 `run(agent, input, { context })` 传入的对象；经 HTTP 接口运行时为空对象 |
| `ctx.signal` | 调用方传了取消信号时才有，耗时操作可以据此提前结束 |

```ts
async execute(input: unknown, ctx: SkillContext) {
  const { orderId } = ctx.context as { orderId: string };   // 由服务端调用方传入，不经过模型
  const { field } = input as { field: string };             // 由模型生成
  return readOrderField(orderId, field);
}
```

需要可信的标识（当前用户、当前处理的是哪条数据）时放进 `context`，不要让模型在参数里转述。服务端如何传入见 [服务端调用](#ai/api.md)。

## 注册规则

- `app/skills/**/*.skill.ts` → `dist/skills/**/*.skill.js`
- `export default` 定义对象
- 在 Agent 的 `skills` 数组中声明后才会对该 Agent 可见

同名 Skill 或 Agent 按原扫描顺序取最后一个，同时告警并给出两份文件的相对位置。请清理旧构建文件和重名定义。同一个 Agent 同时列出同名 Skill 和 Tool 时只向模型提供 Skill，缺少该 Skill 时也不会改调 Tool。不同 Agent 可分别使用这两个名字。

应用可在 Skill 上设置 `capability: { definition, revision }`，再用独立的部署版本[核对注册和绑定](#guide/ai-maintenance.md)。分派时才记录执行标记，旧记录不补写。

## 错误处理

`execute` 抛出的错误不会中断运行，而是作为失败结果回填给模型，模型可以据此重试或向用户说明。因此**用清晰的错误信息 throw** 是推荐做法。

## 在 Skill 中访问业务能力

Skill 是普通模块，可以 `import` 任何业务代码。Skill 不在 Nest 依赖注入容器中，`ctx` 里只有运行上下文，没有服务实例。常见做法：

**直接调用纯函数 / 外部接口**

```ts
import axios from 'axios';

async execute(input) {
  const { orderId } = input as { orderId: string };
  const { data } = await axios.get(`http://order-service/api/order/${orderId}`);
  return data;
}
```

**复用框架内部服务**

```ts
import { createRequire } from 'module';
import * as path from 'path';

const runtimeRequire = createRequire(__filename);
const elpisDist = path.resolve(process.cwd(), 'node_modules/@fsiaonma/elpis/dist');
const { ProjectService } = runtimeRequire(`${elpisDist}/modules/project/project.service`);
const { ModelService } = runtimeRequire(`${elpisDist}/modules/project/model.service`);

const projectService = new ProjectService(new ModelService());
```

**需要 Nest 注入的服务（数据库、配置等）**：改用 [Tool 注册](#ai/tool.md)，在 Nest Service 里注册工具，就能使用依赖注入。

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
