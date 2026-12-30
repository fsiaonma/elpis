import { isDeepStrictEqual } from 'node:util';
import { readCapabilityStamp } from '../skill/capability';
import type { TraceRun } from '../store/store.interface';

type Execution = NonNullable<TraceRun['summary']>['execution'];
const runKey = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
function label(value: unknown): value is string {
  return typeof value === 'string' && /^[\w.-]{1,128}$/.test(value);
}

// 保留 steps 下标供 Observe 定位。计划、未绑定调用和任意业务值均不进入摘要。
function project(value: unknown): unknown {
  if (!value || typeof value !== 'object') return { type: 'omitted' };
  const step = value as Record<string, unknown>;
  // Keep only the phase label. Legacy omitted steps remain ambiguous.
  if (step.type === 'plan' || step.type === 'observe' || step.type === 'guardrail' || step.type === 'final') {
    return { type: step.type };
  }
  if (step.type === 'delegation' && label(step.agent)
    && typeof step.childRunId === 'string' && runKey.test(step.childRunId) && Array.isArray(step.steps)) {
    return { type: 'delegation', agent: step.agent, childRunId: step.childRunId, steps: step.steps.map(project) };
  }
  if (step.type !== 'skill' || !label(step.name)) return { type: 'omitted' };
  const capability = readCapabilityStamp(step.capability);
  if (!capability) return { type: 'omitted' };
  const call = { type: 'skill', name: step.name, capability };
  if (step.error == null) return call;
  if (typeof step.error === 'object' && 'code' in step.error && step.error.code === 'SKILL_ERROR') {
    return { ...call, error: { code: 'SKILL_ERROR' } };
  }
  return { type: 'omitted' };
}

export function summarize(run: TraceRun, execution: Execution): TraceRun {
  const { runId, agentName, createdAt } = run;
  return {
    runId, ...(label(agentName) ? { agentName } : {}), createdAt,
    summary: { execution }, steps: run.steps.map(project),
  };
}

// 混用历史目录或自定义 Store 时也不向摘要调用方交付原文。
export function isSummary(run: TraceRun): boolean {
  const execution = run.summary?.execution;
  if (execution !== 'completed' && execution !== 'cancelled' && execution !== 'failed') return false;
  return runKey.test(run.runId) && typeof run.createdAt === 'string'
    && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(run.createdAt)
    && Array.isArray(run.steps) && isDeepStrictEqual(run, summarize(run, execution));
}
