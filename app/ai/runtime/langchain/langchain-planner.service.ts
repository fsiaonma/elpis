import type { AIMessage, BaseMessage } from '@langchain/core/messages';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../../config/config.service';
import {
  LlmMessage,
  LlmUsage,
  PlanAction,
  PlanActionType,
  PlanResult,
} from '../../contracts';
import { loadGuardrailRules } from '../../guardrail/internal/load-guardrail-config';
import { SkillScannerService } from '../../skill/skill-scanner.service';
import { ToolRegistryService } from '../../tool/tool-registry.service';
import { resolveLlm } from '../internal/load-llm-config';

export interface LangChainPlannerContext {
  skillNames: Set<string>;
  toolNames: Set<string>;
  model?: string;
  signal?: AbortSignal;
}

/** 把 LangChain 消息上的 usage_metadata 转成统一的用量结构；没有时返回 undefined。 */
export function usageFromAIMessage(
  message: { usage_metadata?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } },
): LlmUsage | undefined {
  const meta = message.usage_metadata;
  if (!meta) {
    return undefined;
  }
  const inputTokens = Number(meta.input_tokens) || 0;
  const outputTokens = Number(meta.output_tokens) || 0;
  const totalTokens = Number(meta.total_tokens) || inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

@Injectable()
export class LangChainPlannerService {
  private readonly validateArguments: boolean;

  constructor(
    private readonly configService: ConfigService,
    private readonly skillScannerService: SkillScannerService,
    private readonly toolRegistryService: ToolRegistryService,
  ) {
    this.validateArguments = loadGuardrailRules(configService).validateArguments === true;
  }

  async plan(
    messages: LlmMessage[],
    context: LangChainPlannerContext,
  ): Promise<PlanResult> {
    const { buildAgentStructuredTools, buildAgentToolJsonSchemas } = await import('./skill-tool.adapter');
    const tools = buildAgentStructuredTools(
      this.skillScannerService,
      this.toolRegistryService,
      context.skillNames,
      context.toolNames,
    );
    const toolJsonSchemas = buildAgentToolJsonSchemas(
      this.skillScannerService,
      this.toolRegistryService,
      context.skillNames,
      context.toolNames,
    );

    const resolved = resolveLlm(this.configService, context.model);

    if (resolved.kind === 'langchain') {
      const llmWithTools = tools.length > 0 ? resolved.model.bindTools(tools) : resolved.model;
      const response = await llmWithTools.invoke(
        toLangChainMessages(messages),
        context.signal ? { signal: context.signal } : undefined,
      );
      return withUsage(
        this.toPlanResult(fromAIMessage(response as AIMessage, this.validateArguments), context),
        usageFromAIMessage(response as AIMessage),
      );
    }

    const response = await resolved.provider.chat(messages, {
      model: context.model,
      tools: toolJsonSchemas.length > 0 ? toolJsonSchemas : undefined,
      ...(context.signal ? { signal: context.signal } : {}),
    });
    return withUsage(
      this.toPlanResult(response, context),
      response.usage,
    );
  }

  private toPlanResult(
    response: LlmMessage,
    context: LangChainPlannerContext,
  ): PlanResult {
    // 在消息进入图之前补齐 ID，让拒绝步骤与下一轮的助手、工具消息共用它。
    if (this.validateArguments && response.tool_calls?.some(call => !call.id)) {
      response = {
        ...response,
        tool_calls: response.tool_calls.map(call => call.id ? call : { ...call, id: crypto.randomUUID() }),
      };
    }

    const fromToolCalls = this.parseLlmToolCalls(response, context);
    if (fromToolCalls) {
      const call = response.tool_calls![0];
      return {
        action: fromToolCalls,
        response,
        toolCallId: call.id ?? crypto.randomUUID(),
      };
    }

    return {
      action: { type: 'final', output: response.content },
      response,
    };
  }

  private parseLlmToolCalls(
    response: LlmMessage,
    context: LangChainPlannerContext,
  ): PlanAction | null {
    if (!response.tool_calls?.length) {
      return null;
    }

    const call = response.tool_calls[0];
    const name = call.function.name;
    let args: unknown = {};

    try {
      args = JSON.parse(call.function.arguments || '{}');
    } catch {
      args = {};
    }

    const type = this.resolveActionType(name, context) ?? 'tool';
    return { type, name, args };
  }

  private resolveActionType(
    name: string,
    context: LangChainPlannerContext,
  ): PlanActionType | null {
    if (context.skillNames.has(name)) {
      return 'skill';
    }
    if (context.toolNames.has(name)) {
      return 'tool';
    }
    return null;
  }
}

function withUsage(result: PlanResult, usage: LlmUsage | undefined): PlanResult {
  return usage ? { ...result, usage } : result;
}

function toLangChainMessages(messages: LlmMessage[]): BaseMessage[] {
  const { AIMessage, HumanMessage, SystemMessage, ToolMessage } =
    require('@langchain/core/messages') as typeof import('@langchain/core/messages');
  return messages.map((message) => {
    switch (message.role) {
      case 'system':
        return new SystemMessage(message.content);
      case 'assistant':
        return new AIMessage({
          content: message.content,
          tool_calls: message.tool_calls?.map((call) => ({
            id: call.id ?? crypto.randomUUID(),
            name: call.function.name,
            args: parseToolArgs(call.function.arguments),
            type: 'tool_call' as const,
          })),
        });
      case 'tool':
        return new ToolMessage({
          content: message.content,
          tool_call_id: message.tool_call_id ?? '',
        });
      default:
        return new HumanMessage(message.content);
    }
  });
}

function fromAIMessage(message: AIMessage, validateArguments: boolean): LlmMessage {
  let calls: LlmMessage['tool_calls'] = message.tool_calls?.map(call => ({
    id: call.id,
    type: 'function',
    function: { name: call.name, arguments: JSON.stringify(call.args ?? {}) },
  }));
  if (validateArguments && message.invalid_tool_calls?.length) {
    // LangChain 将解析失败的调用拆出。优先用原始批次保留顺序，由执行节点逐项检查 JSON。
    const raw = message.additional_kwargs?.tool_calls;
    calls = raw?.length === (calls?.length ?? 0) + message.invalid_tool_calls.length ? raw : [
      ...(calls ?? []),
      ...message.invalid_tool_calls.map(call => ({
        id: call.id,
        type: 'function',
        // 缺少原始批次时仍标记为非法 JSON，不能让解析失败的调用以 {} 执行。
        function: { name: call.name ?? '', arguments: '' },
      })),
    ];
  }
  return {
    role: 'assistant',
    content: typeof message.content === 'string'
      ? message.content
      : JSON.stringify(message.content ?? ''),
    tool_calls: calls,
  };
}

function parseToolArgs(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || '{}');
    return typeof parsed === 'object' && parsed !== null
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}
