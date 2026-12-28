# Tool

Tool 是运行时注册在 `ToolRegistryService` 中的能力，有三种来源：

| 来源 | source | 示例 |
| --- | --- | --- |
| 框架内置 | `builtin` | `retrieve`、`invoke_agent` |
| MCP 服务 | `mcp` | `list_directory`、`write_file` 等，见 [MCP](#ai/mcp.md) |
| 业务注册 | `builtin` | 在 Nest Service 中调用 `register()` |

Agent 在 `tools` 数组中按名字声明后才能使用。

## 内置工具

| 名称 | 作用 | 入参 |
| --- | --- | --- |
| `retrieve` | 从向量库检索知识片段，见 [RAG](#ai/rag.md) | `{ query: string }` |
| `invoke_agent` | 调用另一个 Agent，见 [多 Agent](#ai/multi-agent.md) | `{ agent: string, input: string }` |

`retrieve` 的名称和描述可以通过 `ai.rag.tool.name` / `ai.rag.tool.description` 修改。

## ToolDefinition

```ts
interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema
  execute(input: unknown): Promise<unknown>;
  source?: 'builtin' | 'mcp';
  result?: ToolResultOptions;           // 可选，结果回填给模型前的处理方式
}
```

### 结果回填规则

工具结果回填给模型前默认会压缩：超过 60 字符的字符串被截短，整体超过 2400 字符时只保留 id 类字段。返回长文本的工具（读文件、查日志）可以用 `result` 调整，Skill 的 `result` 字段含义相同：

```ts
interface ToolResultOptions {
  compact?: boolean;         // false：原样回填，不压缩
  maxTextLength?: number;    // 单个字符串的长度上限
  maxPayloadLength?: number; // 回填内容整体的长度上限
}
```

| 写法 | 效果 |
| --- | --- |
| 不配置 | 默认规则 |
| `{ compact: false }` | 原样回填，长度不限 |
| `{ compact: false, maxPayloadLength: 20000 }` | 原样回填，超过上限时截断并带 `truncated: true` |
| `{ maxTextLength: 2000, maxPayloadLength: 20000 }` | 仍按默认规则整理结构，只放宽长度上限 |

失败结果（`execute` 抛错）不受这项配置影响。

同名 Tool 后注册者生效，包含对 MCP 工具的显式包装。每次覆盖均会告警。用 `toolRegistry.conflict(name)` 查看最近一次的 `previous` 和 `current`，无覆盖时为 `undefined`。来源用从零开始的内置工厂下标 `builtin[0]`、本次加载的服务与工具下标 `mcp[0].tools[0]` 或应用注册次序 `application[0]` 表示。包装器沿用原工具的 `source` 也按实际注册位置记录。不要依赖覆盖顺序选择业务实现。

## 业务注册工具

当工具需要访问数据库、调用其他 Service 时，在 Nest Provider 里注册。

**1. 取得 ToolRegistryService**

`ToolRegistryService` 从 `@fsiaonma/elpis/nest` 导入，实例通过 `ModuleRef` 获取：

```ts
import { ToolRegistryService } from '@fsiaonma/elpis/nest';

const registry = this.moduleRef.get(ToolRegistryService, { strict: false });
```

**2. 在启动钩子中注册**

```ts
// app/modules/ai-tools/order-tools.service.ts
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { DatabaseProvider, ToolRegistryService } from '@fsiaonma/elpis/nest';

@Injectable()
export class OrderToolsService implements OnApplicationBootstrap {
  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly databaseProvider: DatabaseProvider,
  ) {}

  onApplicationBootstrap() {
    const registry = this.moduleRef.get(ToolRegistryService, { strict: false });

    registry.register({
      name: 'query_order',
      description: '按订单号查询订单状态与金额',
      source: 'builtin',
      inputSchema: {
        type: 'object',
        properties: { orderId: { type: 'string' } },
        required: ['orderId'],
      },
      execute: async (input) => {
        const { orderId } = input as { orderId: string };
        const row = await this.databaseProvider.db!('t_order').where({ order_id: orderId }).first();
        if (!row) throw new Error(`订单不存在: ${orderId}`);
        return { orderId, status: row.status, amount: row.amount };
      },
    });
  }
}
```

```ts
// app/modules/ai-tools/ai-tools.module.ts
import { Module } from '@nestjs/common';
import { ExtendModule } from '@fsiaonma/elpis/nest';
import { OrderToolsService } from './order-tools.service';

@Module({
  imports: [ExtendModule],
  providers: [OrderToolsService],
})
export class AiToolsModule {}
```

**3. 在 Agent 中声明**

```ts
const agent: AgentDefinition = {
  name: 'customer-service',
  skills: [],
  tools: ['query_order', 'retrieve'],
  prompt: '你是客服，用户询问订单时先调用 query_order。',
};
```

## 包装已有工具

`register()` 同名会覆盖，可用于给 MCP 工具加缓存、改写入参或结果：

```ts
onApplicationBootstrap() {
  const registry = this.moduleRef.get(ToolRegistryService, { strict: false });

  const original = registry.get('parse_resume');
  if (!original) return;

  registry.register({
    ...original,
    execute: async (input) => {
      const result = await original.execute(input);
      saveToSession(input, result);   // 记录结果，供后续工具使用
      return result;
    },
  });
}
```

> MCP 工具在 MCP 模块初始化（`onModuleInit`）时注册，`onApplicationBootstrap` 晚于它执行，因此这里一定能取到。

## 查看工具

`GET /api/ai/tool/list` 返回 `[{ name, description, inputSchema, source }]`。
