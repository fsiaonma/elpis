import { AsyncLocalStorage } from 'node:async_hooks';
import { AgentStreamEvent, Step } from '../../contracts';

export type StepEmitter = (event: AgentStreamEvent) => void;

export interface DelegationContext {
  runId: string;
  agentName: string;
  agentStack: string[];
  depth: number;
  parentSteps: Step[];
  iteration: number;
  emit?: StepEmitter;
  /** 调用方通过 run / streamRun 传入的上下文，被委派的 Agent 沿用。 */
  callerContext?: Record<string, unknown>;
  /** 取消信号，被委派的 Agent 沿用。 */
  signal?: AbortSignal;
}

export const delegationContext = new AsyncLocalStorage<DelegationContext>();

export function runWithDelegationContext<T>(
  context: DelegationContext,
  fn: () => Promise<T>,
): Promise<T> {
  return delegationContext.run(context, fn);
}
