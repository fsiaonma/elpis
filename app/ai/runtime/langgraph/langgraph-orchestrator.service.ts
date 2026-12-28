import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../../config/config.service';
import { AccessDenied, allowed, scopeKey, type RunAccess } from '../../access';
import { AgentDefinition } from '../../agent/agent.interface';
import { AgentScannerService } from '../../agent/agent-scanner.service';
import { GuardrailService } from '../../guardrail/guardrail.service';
import {
  AgentRunAbortedError,
  AgentStreamEvent,
  ExecuteError,
  LlmMessage,
  LlmUsage,
  RunOptions,
  RunResult,
  Step,
} from '../../contracts';
import { CheckpointService } from '../../memory/checkpoint.service';
import { ThreadTurns } from '../../memory/internal/thread-turns';
import { ThreadService } from '../../memory/thread.service';
import { ExecutorService } from '../../tool/executor.service';
import { ThreadCheckpoint } from '../../store/store.interface';
import { TraceService } from '../../trace/trace.service';
import {
  delegationContext,
  runWithDelegationContext,
  StepEmitter,
} from '../delegation/delegation.context';
import { LangChainPlannerService } from '../langchain/langchain-planner.service';
import {
  resolveMaxDelegationDepth,
  resolveMaxIterations,
  resolveRecursionLimit,
} from '../internal/load-runtime-config';
import type { AgentGraphHooks } from './agent.graph';
import { AgentGraphState } from './agent.state';

interface RunContext {
  agent: AgentDefinition;
  skillNames: Set<string>;
  toolNames: Set<string>;
  messages: LlmMessage[];
  userContent: string;
}

const MAX_ITER_OUTPUT = 'Reached maximum iterations without a final answer.';
const ABORTED_OUTPUT = 'Run aborted.';

/** 第三个参数既可以是 threadId 字符串（原有写法），也可以是 RunOptions。 */
function normalizeRunOptions(threadIdOrOptions?: string | RunOptions): RunOptions {
  if (typeof threadIdOrOptions === 'string') {
    return { threadId: threadIdOrOptions };
  }
  return threadIdOrOptions ?? {};
}

function isUsage(value: unknown): value is LlmUsage {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const usage = value as Record<string, unknown>;
  return (
    typeof usage.inputTokens === 'number' &&
    typeof usage.outputTokens === 'number' &&
    typeof usage.totalTokens === 'number'
  );
}

/** 汇总步骤（含委派步骤里的子步骤）上记录的模型用量；没有任何用量时返回 undefined。 */
export function sumStepUsage(steps: Step[]): LlmUsage | undefined {
  let total: LlmUsage | undefined;
  const visit = (list: Step[]): void => {
    for (const step of list) {
      if (isUsage(step.usage)) {
        total = {
          inputTokens: (total?.inputTokens ?? 0) + step.usage.inputTokens,
          outputTokens: (total?.outputTokens ?? 0) + step.usage.outputTokens,
          totalTokens: (total?.totalTokens ?? 0) + step.usage.totalTokens,
        };
      }
      if (Array.isArray(step.steps)) {
        visit(step.steps);
      }
    }
  };
  visit(steps);
  return total;
}

@Injectable()
export class LangGraphOrchestratorService {
  private readonly turns = new ThreadTurns();

  constructor(
    private readonly configService: ConfigService,
    private readonly agentScannerService: AgentScannerService,
    private readonly plannerService: LangChainPlannerService,
    private readonly executorService: ExecutorService,
    private readonly guardrailService: GuardrailService,
    private readonly traceService: TraceService,
    private readonly threadService: ThreadService,
    private readonly checkpointService: CheckpointService,
  ) {}

  private async authorizeRun(access: RunAccess, agent: string, threadId?: string) {
    if (!await allowed(access, { type: 'run', agent, threadId })) throw new AccessDenied();
    return scopeKey(access.scope);
  }

  async run(
    agentName: string,
    input: unknown,
    threadIdOrOptions?: string | RunOptions,
  ): Promise<RunResult> {
    const options = normalizeRunOptions(threadIdOrOptions);
    const owner = options.access ? await this.authorizeRun(options.access, agentName, options.threadId) : undefined;
    const resolvedThreadId = this.threadService.ensureThread(options.threadId);
    const storageId = owner ? scopeKey(owner, agentName, resolvedThreadId) : resolvedThreadId;
    const userContent =
      typeof input === 'string' ? input : JSON.stringify(input ?? {});

    const guardrailResult = this.guardrailService.check(userContent);
    const runId = this.traceService.createRun({ agentName, input, owner });
    const steps: Step[] = [];

    if (!guardrailResult.safe) {
      return this.buildBlockedResult(
        runId,
        steps,
        guardrailResult.reason,
        resolvedThreadId,
      );
    }

    const turn = this.turns.open(storageId, this.checkpointService);
    let result: Omit<RunResult, 'threadId'> | undefined;
    try {
      const context = this.buildContext(agentName, input, await turn.load());
      if (options.access) await this.restrict(context, options.access);
      result = await runWithDelegationContext(
        {
          runId,
          agentName,
          agentStack: [agentName],
          depth: 0,
          parentSteps: steps,
          iteration: 0,
          callerContext: options.context,
          access: options.access,
          signal: options.signal,
        },
        () => this.runGraph(runId, context, steps, undefined, options),
      );
      const { output } = result;
      this.traceService.finalize(runId, output);
      await turn.commit(base => this.appendTurn(storageId, base, context.userContent, output));
    } catch (error) {
      if (result) throw error; // 模型已完成，记忆写入失败不改写 Trace。
      throw this.handleRunError(runId, error, options.signal);
    } finally {
      turn.release();
    }

    return { ...result, threadId: resolvedThreadId };
  }

  async *streamRun(
    agentName: string,
    input: unknown,
    threadIdOrOptions?: string | RunOptions,
  ): AsyncGenerator<AgentStreamEvent> {
    const options = normalizeRunOptions(threadIdOrOptions);
    const owner = options.access ? await this.authorizeRun(options.access, agentName, options.threadId) : undefined;
    const resolvedThreadId = this.threadService.ensureThread(options.threadId);
    const storageId = owner ? scopeKey(owner, agentName, resolvedThreadId) : resolvedThreadId;
    const userContent =
      typeof input === 'string' ? input : JSON.stringify(input ?? {});

    const guardrailResult = this.guardrailService.check(userContent);
    const runId = this.traceService.createRun({ agentName, input, owner });
    const steps: Step[] = [];

    if (!guardrailResult.safe) {
      const blocked = this.buildBlockedResult(
        runId,
        steps,
        guardrailResult.reason,
        resolvedThreadId,
      );
      yield { event: 'step', data: blocked.steps[0]! };
      yield { event: 'done', data: blocked };
      return;
    }

    const turn = this.turns.open(storageId, this.checkpointService);
    let result: Omit<RunResult, 'threadId'> | undefined;
    try {
      const context = this.buildContext(agentName, input, await turn.load());
      if (options.access) await this.restrict(context, options.access);
      result = yield* this.runGraphStream(runId, context, steps, options);
      const { output } = result;
      this.traceService.finalize(runId, output);
      await turn.commit(base => this.appendTurn(storageId, base, context.userContent, output));
    } catch (error) {
      if (result) throw error;
      throw this.handleRunError(runId, error, options.signal);
    } finally {
      turn.release();
    }

    yield { event: 'done', data: { ...result, threadId: resolvedThreadId } };
  }

  async invokeDelegatedAgent(
    targetAgent: string,
    input: string,
  ): Promise<{ runId: string; output: string } | { ok: false; error: ExecuteError }> {
    const parent = delegationContext.getStore();
    if (!parent) {
      return {
        ok: false,
        error: {
          code: 'NO_DELEGATION_CONTEXT',
          message: 'invoke_agent is only available during an agent run',
        },
      };
    }

    if (parent.access && !await allowed(parent.access, {
      type: 'delegate', agent: targetAgent, parent: parent.agentName,
    })) {
      return { ok: false, error: { code: 'GUARDRAIL_BLOCKED', message: 'Access denied' } };
    }
    const maxDepth = resolveMaxDelegationDepth(this.configService);
    if (parent.depth >= maxDepth) {
      return {
        ok: false,
        error: {
          code: 'DELEGATION_DEPTH_EXCEEDED',
          message: `delegation depth exceeded (max ${maxDepth})`,
        },
      };
    }

    if (targetAgent === parent.agentName || parent.agentStack.includes(targetAgent)) {
      return {
        ok: false,
        error: {
          code: 'DELEGATION_CYCLE',
          message: `agent "${targetAgent}" is already on the delegation stack`,
        },
      };
    }

    const agent = this.agentScannerService.get(targetAgent);
    if (!agent) {
      return {
        ok: false,
        error: {
          code: 'AGENT_NOT_FOUND',
          message: `agent not found: ${targetAgent}`,
        },
      };
    }

    const guardrailResult = this.guardrailService.check(input);
    if (!guardrailResult.safe) {
      return {
        ok: false,
        error: {
          code: 'GUARDRAIL_BLOCKED',
          message: guardrailResult.reason ?? 'Request blocked by guardrail.',
        },
      };
    }

    const childRunId = this.traceService.createRun({
      agentName: targetAgent, input, owner: parent.access ? scopeKey(parent.access.scope) : undefined,
    });
    const startedAt = Date.now();
    const childSteps: Step[] = [];
    const delegationStep: Step = {
      type: 'delegation',
      iteration: parent.iteration,
      agent: targetAgent,
      childRunId,
      status: 'running',
      startedAt,
      steps: childSteps,
    };

    parent.parentSteps.push(delegationStep);
    this.traceService.addStep(parent.runId, delegationStep);
    // 起始事件保留发出时的状态，避免后续追加步骤或收尾时改写它。
    parent.emit?.({ event: 'step', data: { ...delegationStep, steps: [] } });

    const forwardChildStep: StepEmitter | undefined = parent.emit
      ? (event) => {
          if (event.event !== 'step') {
            return;
          }
          parent.emit?.({
            event: 'step',
            data: {
              ...event.data,
              agent: targetAgent,
              parentRunId: parent.runId,
            },
          });
        }
      : undefined;

    try {
      const childContext = this.buildContext(targetAgent, input, null);
      if (parent.access) await this.restrict(childContext, parent.access);
      const childResult = await runWithDelegationContext(
        {
          runId: childRunId,
          agentName: targetAgent,
          agentStack: [...parent.agentStack, targetAgent],
          depth: parent.depth + 1,
          parentSteps: childSteps,
          iteration: 0,
          emit: parent.emit,
          callerContext: parent.callerContext,
          access: parent.access,
          signal: parent.signal,
          streamSignal: parent.streamSignal,
        },
        () =>
          this.runGraph(childRunId, childContext, childSteps, forwardChildStep, {
            context: parent.callerContext,
            signal: parent.signal,
          }),
      );

      this.traceService.finalize(childRunId, childResult.output);
      delegationStep.status = 'done';
      return { runId: childRunId, output: childResult.output };
    } catch (error) {
      const failure = this.handleRunError(childRunId, error, parent.signal ?? parent.streamSignal);
      delegationStep.status = failure instanceof AgentRunAbortedError ? 'aborted' : 'failed';
      throw failure;
    } finally {
      delegationStep.endedAt = Date.now();
      parent.emit?.({ event: 'step', data: { ...delegationStep } });
    }
  }

  private async runGraph(
    runId: string,
    context: RunContext,
    steps: Step[],
    forwardEmit?: StepEmitter,
    options: RunOptions = {},
  ): Promise<Omit<RunResult, 'threadId'>> {
    const maxIterations = resolveMaxIterations(this.configService);
    const recursionLimit = resolveRecursionLimit(this.configService);
    const hooks = this.createHooks(steps, runId, forwardEmit);
    const signal = options.signal ?? delegationContext.getStore()?.streamSignal;

    const { buildAgentGraph } = await import('./agent.graph');
    const graph = buildAgentGraph({
      planner: this.plannerService,
      executor: this.executorService,
      maxIterations,
      skillNames: context.skillNames,
      toolNames: context.toolNames,
      model: context.agent.model,
      hooks,
      skillContext: this.buildSkillContext(runId, context.agent.name, options),
      signal,
      runId,
    });

    const initialState: AgentGraphState = {
      messages: context.messages,
      iteration: 0,
      planResult: null,
      executeResult: null,
      executeBatch: null,
      observation: null,
      output: null,
      done: false,
    };

    const finalState = await graph.invoke(initialState, { recursionLimit });
    const output = this.resolveGraphOutput(finalState, steps);

    return this.buildRunResult(runId, output, steps, signal);
  }

  private async *runGraphStream(
    runId: string,
    context: RunContext,
    steps: Step[],
    options: RunOptions = {},
  ): AsyncGenerator<AgentStreamEvent, Omit<RunResult, 'threadId'>> {
    const maxIterations = resolveMaxIterations(this.configService);
    const recursionLimit = resolveRecursionLimit(this.configService);
    const pending: AgentStreamEvent[] = [];
    // 消费者提前 return 时，只中止当前流，不改变调用方持有的信号。
    const consumer = new AbortController();
    const signal = options.signal ? AbortSignal.any([options.signal, consumer.signal]) : undefined;
    let wake: (() => void) | undefined;

    const pulse = (): void => {
      const notify = wake;
      wake = undefined;
      notify?.();
    };

    const emit: StepEmitter = (event) => {
      pending.push(event);
      pulse();
    };

    const hooks = this.createHooks(steps, runId, emit);

    const { buildAgentGraph } = await import('./agent.graph');
    const graph = buildAgentGraph({
      planner: this.plannerService,
      executor: this.executorService,
      maxIterations,
      skillNames: context.skillNames,
      toolNames: context.toolNames,
      model: context.agent.model,
      hooks,
      skillContext: this.buildSkillContext(runId, context.agent.name, { ...options, signal }),
      signal: signal ?? consumer.signal,
      runId,
    });

    const initialState: AgentGraphState = {
      messages: context.messages,
      iteration: 0,
      planResult: null,
      executeResult: null,
      executeBatch: null,
      observation: null,
      output: null,
      done: false,
    };

    let finalState: AgentGraphState = initialState;
    let graphDone = false;
    let graphError: unknown;

    const produce = async (): Promise<void> => {
      try {
        const stream = await graph.stream(initialState, {
          streamMode: 'updates',
          recursionLimit,
        });

        for await (const chunk of stream) {
          const update = Object.values(chunk)[0] as Partial<AgentGraphState> | undefined;
          if (update) {
            finalState = { ...finalState, ...update };
          }
          pulse();
        }
      } catch (error) {
        graphError = error;
      } finally {
        graphDone = true;
        pulse();
      }
    };

    // 只有图的生产任务使用当前委派上下文。消费事件的调用方可能同时开启其他流。
    const graphTask = runWithDelegationContext({
      runId,
      agentName: context.agent.name,
      agentStack: [context.agent.name],
      depth: 0,
      parentSteps: steps,
      iteration: 0,
      emit,
      callerContext: options.context,
      access: options.access,
      signal,
      streamSignal: consumer.signal,
    }, produce);

    let drained = false;
    try {
      while (!graphDone || pending.length > 0) {
        while (pending.length > 0) {
          const event = pending.shift()!;
          // 取消后保留执行、清理和委派的事件，丢弃尚未交付的回答。
          if (signal?.aborted && (
            event.event === 'delta' || (event.event === 'step' && event.data.type === 'final')
          )) continue;
          yield event;
        }

        if (graphDone) break;

        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      }
      drained = true;
    } finally {
      // yield* 被提前关闭时，外层不会执行正常收尾。等已分派的步骤和清理完成再保存。
      if (!drained) {
        consumer.abort();
        await graphTask;
        this.traceService.finalize(runId, ABORTED_OUTPUT, 'cancelled');
      }
    }

    await graphTask;

    if (graphError) {
      throw graphError;
    }

    const output = this.resolveGraphOutput(finalState, steps);

    return this.buildRunResult(runId, output, steps, signal);
  }

  private buildRunResult(
    runId: string,
    output: string,
    steps: Step[],
    signal?: AbortSignal,
  ): Omit<RunResult, 'threadId'> {
    if (signal?.aborted) throw new AgentRunAbortedError(runId);
    const usage = sumStepUsage(steps);
    return {
      runId,
      output,
      steps,
      ...(usage ? { usage } : {}),
    };
  }

  private buildSkillContext(
    runId: string,
    agentName: string,
    options: RunOptions,
  ): Record<string, unknown> {
    return {
      runId,
      agentName,
      context: options.context ?? {},
      ...(options.signal ? { signal: options.signal } : {}),
    };
  }

  /** 运行出错时收尾：被取消的运行统一抛出 AgentRunAbortedError，并在 Trace 里留下结果。 */
  private handleRunError(runId: string, error: unknown, signal?: AbortSignal): unknown {
    if (error instanceof AgentRunAbortedError || signal?.aborted) {
      this.traceService.finalize(runId, ABORTED_OUTPUT, 'cancelled');
      return error instanceof AgentRunAbortedError
        ? error
        : new AgentRunAbortedError(runId);
    }
    this.traceService.close(runId);
    return error;
  }

  private createHooks(
    steps: Step[],
    runId: string,
    emit?: StepEmitter,
  ): AgentGraphHooks {
    return {
      onPlanStep: (partial) => {
        this.syncDelegationIteration(partial.iteration);
        const step = this.recordStep(steps, runId, partial);
        emit?.({ event: 'step', data: step });
      },
      onExecuteStep: (partial) => {
        this.syncDelegationIteration(partial.iteration);
        const step = this.recordStep(steps, runId, partial);
        emit?.({ event: 'step', data: step });
      },
      onObserveStep: (partial) => {
        this.syncDelegationIteration(partial.iteration);
        const step = this.recordStep(steps, runId, partial);
        emit?.({ event: 'step', data: step });
      },
      onFinalStep: (partial) => {
        this.syncDelegationIteration(partial.iteration);
        const step = this.recordStep(steps, runId, partial);
        emit?.({ event: 'delta', data: { content: partial.output as string } });
        emit?.({ event: 'step', data: step });
      },
    };
  }

  private syncDelegationIteration(iteration: number): void {
    const context = delegationContext.getStore();
    if (context) {
      context.iteration = iteration;
    }
  }

  private resolveGraphOutput(finalState: AgentGraphState, steps: Step[]): string {
    const candidates = [
      finalState.output,
      finalState.planResult?.action.output,
      finalState.planResult?.response.content,
    ].filter((value): value is string => typeof value === 'string' && value.trim() !== '');

    for (const candidate of candidates) {
      if (candidate !== MAX_ITER_OUTPUT) {
        return candidate;
      }
    }

    for (let index = steps.length - 1; index >= 0; index -= 1) {
      const step = steps[index]!;
      if (
        step.type === 'final' &&
        typeof step.output === 'string' &&
        step.output.trim() !== '' &&
        step.output !== MAX_ITER_OUTPUT
      ) {
        return step.output;
      }
    }

    return candidates[0] ?? MAX_ITER_OUTPUT;
  }

  // 模型收到的定义与执行器共用本次许可集合。每个子运行重新核准。
  private async restrict(context: RunContext, access: RunAccess): Promise<void> {
    const agent = context.agent.name;
    for (const name of context.skillNames) {
      if (!await allowed(access, { type: 'skill', agent, name })) context.skillNames.delete(name);
    }
    for (const name of context.toolNames) {
      if (!await allowed(access, { type: 'tool', agent, name })) context.toolNames.delete(name);
    }
  }

  private buildContext(
    agentName: string,
    input: unknown,
    checkpoint: ThreadCheckpoint | null,
  ): RunContext {
    const agent = this.agentScannerService.get(agentName);
    if (!agent) {
      throw new Error(`agent not found: ${agentName}`);
    }

    const skillNames = new Set(agent.skills);
    const toolNames = new Set(agent.tools);
    // 和分派保持同一优先级。即使声明的 Skill 缺失，也不能悄悄换成 Tool。
    for (const name of skillNames) toolNames.delete(name);
    const userContent =
      typeof input === 'string' ? input : JSON.stringify(input ?? {});

    const historyCheckpoint = checkpoint
      ? { ...checkpoint, messages: this.threadService.truncate(checkpoint.messages) }
      : null;
    const historyMessages = this.threadService.buildContextMessages(historyCheckpoint);

    const messages: LlmMessage[] = [
      { role: 'system', content: agent.prompt ?? '' },
      ...historyMessages,
      { role: 'user', content: userContent },
    ];

    return {
      agent,
      skillNames,
      toolNames,
      messages,
      userContent,
    };
  }

  private appendTurn(
    threadId: string,
    checkpoint: ThreadCheckpoint | null,
    userContent: string,
    output: string,
  ): ThreadCheckpoint {
    const baseCheckpoint = checkpoint ?? {
      threadId,
      messages: [],
      updatedAt: Date.now(),
    };
    const updated = this.threadService.appendTurn(baseCheckpoint, userContent, output);
    return {
      ...updated,
      messages: this.threadService.truncate(updated.messages),
    };
  }

  private buildBlockedResult(
    runId: string,
    steps: Step[],
    reason: string | undefined,
    threadId: string,
  ): RunResult {
    const guardStep = this.recordStep(steps, runId, {
      type: 'guardrail',
      iteration: 0,
      reason,
    });
    const output = reason ?? 'Request blocked by guardrail.';
    this.traceService.finalize(runId, output);

    return {
      runId,
      output,
      steps: [guardStep],
      threadId,
    };
  }

  private recordStep(steps: Step[], runId: string, step: Step): Step {
    const endedAt = typeof step.endedAt === 'number' ? step.endedAt : Date.now();
    const recorded: Step = {
      ...step,
      startedAt: typeof step.startedAt === 'number' ? step.startedAt : endedAt,
      endedAt,
    };
    steps.push(recorded);
    this.traceService.addStep(runId, recorded);
    return recorded;
  }
}
