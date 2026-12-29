# 记忆与多轮对话

Elpis 以 **thread（会话线程）** 为单位保存对话历史。使用内置 HTTP 续接时，必须保持相同的[授权范围](#ai/api.md#接入受信身份)、Agent 和 `threadId`，并确保历史已保存。本地未配置身份策略时仅支持单轮。

## 使用

第一次调用不传 `threadId`，框架会生成一个并在结果中返回：

```js
const first = await $curl({
  url: '/api/ai/agent/run',
  data: { agent: 'project-assistant', input: '查询 main 项目配置' },
});
const { threadId } = first.data;
```

后续调用带上它：

```js
await $curl({
  url: '/api/ai/agent/run',
  data: { agent: 'project-assistant', input: '刚才查的是哪个项目？', threadId },
});
```

每次省略 `threadId` 都会新建会话。框架仍保存本轮对话，后续请求可用返回的 ID 继续。

## 存储

```js
ai: {
  store: {
    memory: {
      path: './data/memory',   // 默认 .elpis/memory
      maxTurns: 20,            // 保存和带入上下文的最近消息条数，默认 20
    },
  },
}
```

- 每轮对话保存 `user` 与最终 `assistant` 回答两条消息，工具调用过程不进入记忆
- `maxTurns` 按消息条数截断，20 条通常对应 10 轮问答
- 子 Agent（`invoke_agent`）不读取线程记忆，只接收委派时的输入

同一编排器中，多个请求可以同时使用一个 `threadId`。每轮规划使用开始时读到的历史。保存时按提交顺序逐轮追加，若有其他轮次已提交，先重读最新历史，再应用 `maxTurns`。不同线程的读写互不等待。跨 Nest 上下文或跨进程并发需要共享存储提供协调。

默认文件记忆在目标目录写好完整 JSON 后改名替换，同目录写入或替换失败时保留旧检查点。服务账号需要目录写入权限。该方式防止读到半份 JSON，不能保证掉电持久性或跨进程互斥。若使用多副本服务，请在共享 Store 侧协调提交。

## 替换会话存储

Server 和 Job 默认使用文件存储。可以在业务项目的 `config/config.default.js` 中把 `ai.store.memory.use` 设为一个类。下面的例子只在当前 Nest 上下文中保存会话，适合本地测试。

```js
class InProcessStore {
  constructor() {
    this.rows = new Map();
  }

  async load(threadId) {
    return this.rows.get(threadId) ?? null;
  }

  async save(checkpoint) {
    this.rows.set(checkpoint.threadId, checkpoint);
  }
}

module.exports = {
  ai: {
    store: { memory: { use: InProcessStore, maxTurns: 20 } },
  },
};
```

TypeScript 项目可从 `@fsiaonma/elpis/nest` 导入 `MemoryStore`、`ThreadCheckpoint` 和 `MemoryEntry` 类型。`load(threadId)` 返回检查点或 `null`，`save(checkpoint)` 按 `threadId` 保存 `{ threadId, messages, updatedAt }`，其中 `updatedAt` 为 Unix 毫秒。两者均返回 Promise。`delete(threadId)` 可选。

- 框架为每个 Nest 上下文调用一次 `new InProcessStore(configService)`。构造函数可用 `ConfigService` 读取业务配置，也可像示例一样省略参数。需要释放连接时可实现 `onModuleDestroy()`。
- 每次 `jobStart` 都使用独立实例。跨 Job、跨进程或重启后需要继续会话时，请把检查点保存到共享存储。示例中的 Map 无容量限制。
- 设置 `use` 后，框架跳过文件记忆目录的初始化，保留 `maxTurns`。构造失败或缺少 `load`、`save` 方法会导致启动失败。省略 `use` 时原文件路径和旧配置继续生效。
- `load(threadId)` 返回的检查点必须属于请求的线程。读取失败或 `threadId` 不匹配时，本轮在调用模型前结束，不写入记忆。已创建的 Trace 保留输入和已有步骤，不填充成功输出。
- 保存记忆失败会向调用方报告错误。此时模型已经完成，Trace 中仍可见回答，但该回答未必已写入会话。
- Trace 和向量存储仍各自初始化。Trace 可能包含输入和输出，替换会话存储无法关闭 Trace 写入。

## threadEnabled

```js
ai: {
  agent: { threadEnabled: true },   // 框架默认 false
}
```

`GET /api/ai/agent/config` 返回的 `threadEnabled` 供前端决定是否保存并回传 `threadId`。即使它为 `false`，服务端也会按线程读写会话。

```js
const { data: cfg } = await $curl({ method: 'get', url: '/api/ai/agent/config' });
let threadId = cfg.threadEnabled ? sessionStorage.getItem('threadId') : undefined;

const res = await $curl({ url: '/api/ai/agent/run', data: { agent, input, threadId } });
if (cfg.threadEnabled) sessionStorage.setItem('threadId', res.data.threadId);
```

## 新建会话

前端丢弃当前 `threadId`，下一次请求不传即可。
