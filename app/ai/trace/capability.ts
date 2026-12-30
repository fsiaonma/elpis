import type { CapabilityStamp } from '../contracts';
import { stepsCalled, stepsSucceeded } from '../eval/assertions';
import { readCapabilityStamp } from '../skill/capability';
import type { TraceRun } from '../store/store.interface';

export interface CapabilityAttempt extends CapabilityStamp {
  runId: string;
  agentName: string;
  skill: string;
  /** 从根运行开始，各层 steps 数组中的下标。 */
  path: number[];
  status: 'succeeded' | 'failed';
  errorCode?: 'SKILL_ERROR';
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isSkillStep(step: unknown): step is Record<string, unknown> & { name: string } {
  return !!step && typeof step === 'object' && 'type' in step && step.type === 'skill'
    && 'name' in step && hasText(step.name);
}

/** 仅读取已授权的运行记录，不根据当前声明补全旧 Trace。 */
export function observeCapabilityRun(trace: TraceRun, capabilityId: string) {
  const { attempts } = scanCapabilityRun(trace, capabilityId);
  return { runId: trace.runId, attempts };
}

/** Internal dispatch audit. A projected-away operation can hide another call. */
export function scanCapabilityRun(trace: TraceRun, capabilityId?: string) {
  const attempts: CapabilityAttempt[] = [];
  let complete = true;
  const seen = new Set<string>();

  function visit(runId: unknown, agentName: unknown, steps: unknown, path: number[]): void {
    if (!hasText(runId) || !hasText(agentName) || !Array.isArray(steps) || seen.has(runId)) {
      complete = false;
      return;
    }
    if (!steps.length) complete = false;
    seen.add(runId);
    steps.forEach((step, index) => {
      if (step?.type === 'delegation') {
        visit(step.childRunId, step.agent, step.steps, [...path, index]);
        return;
      }
      if (['plan','observe','final','guardrail'].includes(step?.type)) return;
      if (!isSkillStep(step)) {
        complete = false;
        return;
      }
      const binding = readCapabilityStamp(step.capability);
      if (!binding || !stepsCalled([step], [step.name])) {
        complete = false;
        return;
      }
      if (capabilityId !== undefined && binding.id !== capabilityId) return;
      attempts.push({
        ...binding, runId, agentName, skill: step.name, path: [...path, index],
        ...(stepsSucceeded([step], [step.name])
          ? { status: 'succeeded' as const }
          : { status: 'failed' as const, errorCode: 'SKILL_ERROR' as const }),
      });
    });
  }

  visit(trace.runId, trace.agentName, trace.steps, []);
  return { attempts, complete };
}
