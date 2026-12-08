import { ToolResultOptions } from '../contracts';

/** Skill 执行时拿到的运行上下文。 */
export interface SkillContext {
  /** 本次运行的 id，可用于查询 Trace。 */
  runId?: string;
  /** 正在调用该 Skill 的 Agent 名称。 */
  agentName?: string;
  /** 调用方通过 run / streamRun 的 options.context 传入的内容。 */
  context?: Record<string, unknown>;
  /** 运行的取消信号，耗时操作可据此提前结束。 */
  signal?: AbortSignal;
  [key: string]: unknown;
}

export interface SkillDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** 结果回填给模型前的处理方式，不配置时沿用默认压缩规则。 */
  result?: ToolResultOptions;
  execute(input: unknown, ctx: SkillContext): Promise<unknown>;
}
