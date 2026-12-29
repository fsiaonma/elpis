# MCP 接入

Elpis 内置 [Model Context Protocol](https://modelcontextprotocol.io/) 客户端。启动时连接配置的 MCP Server，拉取工具列表并注册为 `source: 'mcp'` 的 Tool，Agent 在 `tools` 中按工具名声明。还需核对调用者的工具权限。

## 配置

```js
module.exports = {
  ai: {
    mcp: {
      enabled: true,
      servers: [
        // 在应用侧准备下文的 hello 服务。只启用需要的连接。
        {
          name: 'hello',
          command: 'node',
          args: ['mcp-servers/hello/server.mjs'],
        },
        // 远程地址仅为示意，使用前替换成自己的服务
        {
          name: 'search',
          url: 'https://mcp.example.com/mcp',
          headers: { Authorization: `Bearer ${process.env.MCP_TOKEN}` },
          timeoutMs: 60000,
        },
      ],
    },
  },
};
```

| 字段 | 说明 |
| --- | --- |
| `enabled` | 总开关 |
| `servers[].name` | 服务名，用于日志 |
| `command` / `args` / `env` / `cwd` | stdio 模式，`cwd` 相对项目根目录 |
| `url` / `headers` | 远程模式 |
| `timeoutMs` | 单次请求超时，默认 30000 |

> `command` 与 `url` **二选一**，同时配置会报错。

## 在 Agent 中使用

启动日志会打印每个服务注册的工具名：

```text
[McpRegistry] server "hello" registered tools: [ 'greet' ]
```

把需要的工具名写进 Agent：

```ts
const agent: AgentDefinition = {
  name: 'assistant',
  skills: [],
  tools: ['greet'],
  prompt: '收到名字时调用 greet，返回问候。',
};
```

`GET /api/ai/tool/list` 只返回当前调用者获准查看的工具名称。工具来源需在服务端确认。

## 自己写一个 MCP Server

任何语言实现 MCP 协议都可以接入。Node.js 示例（`@modelcontextprotocol/sdk`）：

```js
// mcp-servers/hello/server.mjs
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const server = new McpServer({ name: 'hello', version: '1.0.0' });

server.tool(
  'greet',
  '向某人打招呼',
  { name: z.string().describe('名字') },
  async ({ name }) => ({ content: [{ type: 'text', text: `你好，${name}` }] }),
);

await server.connect(new StdioServerTransport());
```

```js
servers: [
  { name: 'hello', command: 'node', args: ['mcp-servers/hello/server.mjs'] },
]
```

Python 示例（`mcp` 官方 SDK）：

```python
# mcp-servers/document-parser-py/server.py
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("document-parser")

@mcp.tool()
def parse_document(file_path: str) -> dict:
    """模拟解析文档并返回标题"""
    return {"title": "示例文档"}

if __name__ == "__main__":
    mcp.run()
```

## 工具结果

对于上传文档，若需限制单次解析的文件访问、CPU 和内存，可参考 [Sandbox 受控执行](#ai/sandbox.md)。MCP 的 `timeoutMs` 只限制请求等待时间。

MCP 工具返回 `{ content: [{ type: 'text', text }] }`，会原样回填给模型。需要结构化数据时，可在服务端返回 JSON 文本，或参考 [Tool · 包装已有工具](#ai/tool.md) 在 Elpis 侧解析。

## 排查

- 启动时报错：检查 `command` 是否在 PATH 中、`cwd` 是否存在
- stdio 服务**不能往 stdout 打印日志**（会破坏协议），日志请写 stderr
- Python 建议 `-u` 或 `PYTHONUNBUFFERED=1`，避免输出缓冲导致超时
