export interface LlmToolCall {
  id?: string;
  type?: string;
  function: {
    name: string;
    arguments: string;
  };
}

/** 一次或多次模型调用的 token 用量。 */
export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface LlmMessage {
  role: string;
  content: string;
  tool_calls?: LlmToolCall[];
  tool_call_id?: string;
  /** 自定义 LlmProvider 可在返回的消息上带回本次调用的用量。 */
  usage?: LlmUsage;
}

export interface LlmChatOptions {
  model?: string;
  tools?: Record<string, unknown>[];
  stream?: boolean;
  /** 运行被取消时触发，自定义 LlmProvider 可据此中止请求。 */
  signal?: AbortSignal;
}

/**
 * Skill / Tool 的结果回填给模型前的处理方式。
 * 不配置时沿用默认规则（字符串截短、整体超长只保留 id）。
 */
export interface ToolResultOptions {
  /** 设为 false 时原样回填，不做任何压缩。 */
  compact?: boolean;
  /** 在成功的模型消息上标注 observation，区分完整 JSON、摘要与载荷截断。 */
  includeStatus?: boolean;
  /** 单个字符串的长度上限，超过则截断。 */
  maxTextLength?: number;
  /** 回填内容整体的长度上限。 */
  maxPayloadLength?: number;
}

/** run / streamRun 的可选参数。 */
export interface RunOptions {
  /** 仅由服务端传入。未提供时保留原受信进程内调用。 */
  access?: import('../access').RunAccess;
  threadId?: string;
  /** 调用方上下文，原样传给本次运行中的每个 Skill（含被委派的 Agent）。 */
  context?: Record<string, unknown>;
  /** 取消信号。触发后运行在下一个步骤前停止，并抛出 AgentRunAbortedError。 */
  signal?: AbortSignal;
}

/** 运行被取消时抛出的错误。 */
export class AgentRunAbortedError extends Error {
  readonly code = 'RUN_ABORTED';

  constructor(readonly runId?: string) {
    super('agent run aborted');
    this.name = 'AgentRunAbortedError';
  }
}

export interface LlmProvider {
  chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage>;
}

export interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
}

export type StepType =
  | 'plan'
  | 'skill'
  | 'tool'
  | 'observe'
  | 'final'
  | 'guardrail'
  | 'delegation';

export interface Step {
  type: StepType;
  iteration: number;
  agent?: string;
  childRunId?: string;
  steps?: Step[];
  [key: string]: unknown;
}

export type PlanActionType = 'skill' | 'tool' | 'final';

export interface PlanAction {
  type: PlanActionType;
  name?: string;
  args?: unknown;
  output?: string;
}

export interface PlanResult {
  action: PlanAction;
  response: LlmMessage;
  toolCallId?: string;
  /** 本次模型调用的用量；模型服务未返回时为空。 */
  usage?: LlmUsage;
}

export interface ExecuteError {
  code: string;
  message: string;
}

export interface CapabilityStamp {
  id: string;
  implementation: string;
  revision: string;
}

export interface ExecuteResult {
  success: boolean;
  capability?: CapabilityStamp;
  result?: unknown;
  error?: ExecuteError;
  source?: 'builtin' | 'mcp';
  /** 来自 Skill / Tool 定义的 result 配置，决定结果如何回填给模型。 */
  resultOptions?: ToolResultOptions;
}

export interface RunResult {
  runId: string;
  output: string;
  steps: Step[];
  threadId: string;
  /** 本次运行（含被委派的 Agent）的模型用量合计；没有任何一步上报用量时为空。 */
  usage?: LlmUsage;
}

export type AgentStreamEvent =
  | { event: 'delta'; data: { content: string } }
  | { event: 'step'; data: Step }
  | { event: 'done'; data: RunResult };
