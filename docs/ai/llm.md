# LLM 接入

所有模型在 `ai.llm` 中统一声明，Agent 通过名字引用。想先试用 Agent 调用 Skill 的流程，可以直接运行[使用固定模型的示例](#guide/ai-maintenance.md#从库存例子开始)。

## OpenAI 兼容模型

提供 `openai-compatible` 时，`baseURL` 指向服务根地址（含需要的版本前缀）。聊天使用 `/chat/completions`，即使模型别名含有 `codex`，也不会自动切到 `/responses`。请先在已授权的测试网关验证所选模型支持的工具、用量和取消行为。只支持 Responses 的服务可用下方自定义 Provider 接入。

密钥从服务端环境读取。若使用外部跟踪，须另外审核请求、工具结果和回答的可见范围与脱敏策略。

```js
module.exports = {
  ai: {
    llm: {
      default: 'qwen',                 // Agent 未指定 model 时使用
      models: {
        qwen: {
          provider: 'openai-compatible',
          baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
          model: 'qwen-plus',
          apiKey: process.env.QWEN_API_KEY,
        },
        deepseek: {
          provider: 'openai-compatible',
          baseURL: 'https://api.deepseek.com/v1',
          model: 'deepseek-chat',
          apiKey: process.env.DEEPSEEK_API_KEY,
        },
        openai: {
          provider: 'openai-compatible',
          baseURL: 'https://api.openai.com/v1',
          model: 'gpt-4o-mini',
          apiKey: process.env.OPENAI_API_KEY,
        },
        ollama: {
          provider: 'openai-compatible',
          baseURL: 'http://127.0.0.1:11434/v1',
          model: 'qwen2.5:7b',
          apiKey: 'ollama',            // 本地服务随便填一个非空值
        },
      },
    },
  },
};
```

| 字段 | 说明 |
| --- | --- |
| `provider` | 目前内置 `openai-compatible`（基于 `@langchain/openai`） |
| `baseURL` | 接口地址，末尾 `/` 会被去掉 |
| `model` | 模型名，不填时使用配置的 key |
| `apiKey` | 必填；为空或为占位值 `xxxx` 时运行会报错 |

> 模型需要支持 function calling（tools），Agent 才能调用 Skill / Tool。

## 按 Agent 选择模型

```ts
const agent: AgentDefinition = {
  name: 'supervisor',
  model: 'deepseek',   // 对应 ai.llm.models.deepseek
  skills: [],
  tools: ['invoke_agent'],
  prompt: '...',
};
```

## 自定义 Provider

模型不兼容 OpenAI 协议、需要走内网网关、或想离线 Mock 时，实现 `LlmProvider` 并通过 `use` 注入。

```ts
// app/llm-providers/mock.provider.ts
import type { LlmChatOptions, LlmMessage, LlmProvider } from '@fsiaonma/elpis';

export class MockProvider implements LlmProvider {
  // 构造参数为该模型的配置（去掉 use 之后的字段）
  constructor(_entry: { baseURL?: string; model?: string; apiKey?: string }) {}

  async chat(messages: LlmMessage[], _options?: LlmChatOptions): Promise<LlmMessage> {
    const last = messages[messages.length - 1];
    return { role: 'assistant', content: `[mock] ${last.content}` };
  }
}
```

```js
// config/config.default.js
const { MockProvider } = require('../dist/llm-providers/mock.provider');

module.exports = {
  ai: {
    llm: {
      default: 'mock',
      models: {
        mock: { use: MockProvider },
      },
    },
  },
};
```

确保 `tsconfig.include` 包含 `app/llm-providers/**/*.ts`，先执行 `npm run build:modules`。默认模型名 `mock` 对应 `models.mock`。未指定其他模型的 Agent 会使用此本地实现。

### 支持工具调用

`chat` 的 `options.tools` 是 OpenAI 格式的 function 列表。要让 Agent 调用工具，返回值带上 `tool_calls`：

```ts
async chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage> {
  const resp = await myGateway.chat({ messages, tools: options?.tools });
  return {
    role: 'assistant',
    content: resp.content ?? '',
    tool_calls: resp.toolCalls?.map((c) => ({
      id: c.id,
      type: 'function',
      function: { name: c.name, arguments: JSON.stringify(c.args) },
    })),
  };
}
```

### 用量与取消

- 在返回的消息上带 `usage`，框架会把它记到对应的 `plan` 步骤并汇总进 `RunResult.usage`。不带则这次调用不计用量。`openai-compatible` 的模型由框架自动读取，无需处理。
- 调用方取消运行时 `options.signal` 会触发，把它传给底层请求即可及时中止；不处理也可以，运行会在这次调用返回后停止。

```ts
const resp = await myGateway.chat({ messages, tools: options?.tools }, { signal: options?.signal });
return {
  role: 'assistant',
  content: resp.content ?? '',
  usage: {
    inputTokens: resp.usage.prompt_tokens,
    outputTokens: resp.usage.completion_tokens,
    totalTokens: resp.usage.total_tokens,
  },
};
```

### 类型

```ts
interface LlmMessage {
  role: string;            // system / user / assistant / tool
  content: string;
  tool_calls?: { id?: string; type?: string; function: { name: string; arguments: string } }[];
  tool_call_id?: string;   // role 为 tool 时对应的调用 id
  usage?: LlmUsage;        // 可选，本次调用的用量
}

interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

interface LlmChatOptions {
  model?: string;
  tools?: Record<string, unknown>[];
  stream?: boolean;
  signal?: AbortSignal;    // 调用方取消运行时触发
}

interface LlmProvider {
  chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage>;
}
```

## 运行参数

```js
ai: {
  runtime: {
    maxIterations: 5,        // plan → execute 的最大轮数，默认 5
    maxDelegationDepth: 2,   // invoke_agent 最大嵌套深度，默认 2
  },
}
```

复杂任务（例如 Supervisor 调度多个子 Agent）可以把 `maxIterations` 调大。

## Embedding 模型

`openai-compatible` 嵌入使用 `/embeddings`。模型或网关变化时请复核向量维度与既有索引。RAG 使用的向量模型在 `ai.embedding` 中配置，结构与 `ai.llm` 一致，自定义时实现 `EmbeddingProvider.embed(texts): Promise<number[][]>`。见 [RAG](#ai/rag.md)。
