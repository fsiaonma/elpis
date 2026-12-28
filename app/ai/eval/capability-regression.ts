import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { TraceRun } from '../store/store.interface';
import { type CapabilityAttempt, isSkillStep, observeCapabilityRun } from '../trace/capability';
import { runAssertions } from './assertions';
import {
  confirmedFeedbackCases, readPendingCandidate, type FeedbackCandidate, type FeedbackEvalCase, type FeedbackReview,
} from './feedback';

export interface CapabilityRule {
  capabilityId: string;
  skill: string;
  /** 由应用独立定义的完整公开 JSON 结果。 */
  expectedResult: unknown;
  /** 严格验收的对象、调用身份及权限范围标记和完整回答。三项一起审核。 */
  business?: { target: string; scope: string; answer: string };
}

/** 来自受信业务访问记录。不要从模型参数、回答或待验结果生成。 */
export interface CapabilityExecution {
  runId: string;
  capabilityId: string;
  revision: string;
  target: string;
  scope: string;
}

export interface CapabilityReview extends FeedbackReview {
  reviewId: string;
}

export interface CapabilityCheck {
  attempt: CapabilityAttempt;
  resultMatches: boolean | null;
  answerMatches: boolean;
  verdict: 'execution-failed' | 'result-mismatch' | 'answer-mismatch' | 'passed';
}

export interface BusinessCapabilityCheck extends Omit<CapabilityCheck, 'verdict'> {
  targetMatches: boolean;
  scopeMatches: boolean;
  verdict: CapabilityCheck['verdict'] | 'target-mismatch' | 'scope-mismatch';
}

export type CapabilityComparison<Check = CapabilityCheck> =
  | { outcome: 'not-reviewed' | 'incomparable' }
  | {
    outcome: 'fixed' | 'regression' | 'still-failed' | 'still-passed';
    reviewId: string;
    before: Check;
    after: Check;
  };

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function snapshotRule(rule: CapabilityRule): CapabilityRule | undefined {
  try {
    const { capabilityId, skill, expectedResult } = rule;
    if (!hasText(capabilityId) || !hasText(skill)) return;
    const copy: unknown = JSON.parse(JSON.stringify(expectedResult));
    if (!isDeepStrictEqual(copy, expectedResult)) return;
    const standard: CapabilityRule = { capabilityId, skill, expectedResult: copy };
    if ('business' in rule) {
      const { target, scope, answer } = rule.business ?? {};
      if (!hasText(target) || !hasText(scope) || !hasText(answer)) return;
      standard.business = { target, scope, answer };
    }
    return standard;
  } catch {
    // 不能将业务内容或序列化异常带入审核记录。
    return;
  }
}

function reviewKey(id: string, rule: CapabilityRule): string {
  const fields = [id, rule.capabilityId, rule.skill, rule.expectedResult];
  // 未启用严格验收时保留原审核标识。严格模式不能沿用片段匹配的确认。
  if (rule.business) fields.push('business-v1', rule.business);
  return 'review-' + createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

/** 审核人确认候选和业务预期时保存此标识。标识本身不代表已授权或已确认。 */
export function capabilityReviewId(candidate: FeedbackCandidate, rule: CapabilityRule): string {
  const pending = readPendingCandidate(candidate);
  if (!pending) throw new TypeError('Invalid feedback candidate');
  const standard = snapshotRule(rule);
  if (!standard) throw new TypeError('Invalid capability regression rule');
  return reviewKey(pending.id, standard);
}

// 已有一次同名直接调用。严格验收还需排除别名、委派子树中的重复调用和残缺记录。
function unambiguous(
  root: unknown[], direct: unknown, rule: CapabilityRule, seen: Set<string>,
): boolean {
  const pending = [root];
  while (pending.length) {
    const steps = pending.pop()!;
    for (const step of steps) {
      if (!step || typeof step !== 'object' || !('type' in step)) return false;
      if (step.type === 'delegation') {
        const { childRunId, agent, status, steps: children } = step as Record<string, unknown>;
        if (!hasText(childRunId) || seen.has(childRunId) || !hasText(agent)
          || status !== 'done' || !Array.isArray(children)) return false;
        seen.add(childRunId);
        pending.push(children);
      } else if (step.type === 'skill') {
        if (!isSkillStep(step)) return false;
        const binding = step.capability as { id?: unknown } | undefined;
        if (steps === root && step === direct) continue;
        if (step.name === rule.skill || binding?.id === rule.capabilityId) return false;
      }
    }
  }
  return true;
}

// 在比较前只读取一次。先确认唯一性，不得过滤掉错版本、错对象的访问后再挑一次。
function executionPair(
  executions: readonly CapabilityExecution[] | undefined, id: string, before: string, after: string,
): Map<string, CapabilityExecution> | undefined {
  if (!Array.isArray(executions)) return;
  const pair = new Map<string, CapabilityExecution>();
  try {
    for (const row of executions) {
      const { runId, capabilityId } = row;
      if (!hasText(runId) || !hasText(capabilityId)) return;
      if (capabilityId !== id || (runId !== before && runId !== after)) continue;
      if (pair.has(runId)) return;
      const { revision, target, scope } = row;
      if (!hasText(revision) || !hasText(target) || !hasText(scope)) return;
      pair.set(runId, { runId, capabilityId, revision, target, scope });
    }
  } catch {
    // 业务记录可能含敏感字段，读取失败只保留不可判定。
    return;
  }
  return pair.size === 2 ? pair : undefined;
}

function checkRun(
  trace: TraceRun, approved: FeedbackEvalCase, rule: CapabilityRule,
  execution?: CapabilityExecution, runIds?: Set<string>,
): CapabilityCheck | BusinessCapabilityCheck | undefined {
  const { agentName, input, output, steps } = trace;
  if (agentName !== approved.agent || input !== approved.input || typeof output !== 'string' || !Array.isArray(steps)) return;

  // 子运行须以自己的 Trace 和反馈审核。未绑定的同名重试也会让本次比较产生歧义。
  const direct = steps.filter(isSkillStep).filter(step => step.name === rule.skill);
  if (direct.length !== 1) return;
  const [step] = direct;
  if (rule.business && (!runIds || !unambiguous(steps, step, rule, runIds))) return;
  const attempt = observeCapabilityRun(trace, rule.capabilityId).attempts
    .find(item => item.path.length === 1 && item.skill === rule.skill);
  if (!attempt || (attempt.status === 'succeeded' && step.result === undefined)) return;

  const resultMatches = attempt.status === 'succeeded' ? isDeepStrictEqual(step.result, rule.expectedResult) : null;
  const answerMatches = rule.business
    ? output === rule.business.answer
    : runAssertions({ output, steps: [] }, approved.assert).pass;
  const verdict = resultMatches === null ? 'execution-failed'
    : !resultMatches ? 'result-mismatch'
      : !answerMatches ? 'answer-mismatch' : 'passed';
  if (!rule.business) return { attempt, resultMatches, answerMatches, verdict };
  if (!execution || execution.runId !== attempt.runId || execution.revision !== attempt.revision) return;

  const targetMatches = execution.target === rule.business.target;
  const scopeMatches = execution.scope === rule.business.scope;
  return {
    attempt, targetMatches, scopeMatches, resultMatches, answerMatches,
    verdict: resultMatches === null ? 'execution-failed'
      : !scopeMatches ? 'scope-mismatch' : !targetMatches ? 'target-mismatch' : verdict,
  };
}

interface ComparisonInput {
  candidate: FeedbackCandidate;
  reviews?: readonly CapabilityReview[];
  rule: CapabilityRule;
  before: TraceRun;
  after: TraceRun;
  /** 严格模式提供两轮完整的受信记录。缺失时不作修复判定。 */
  executions?: readonly CapabilityExecution[];
}

/** 两次运行只接收同一份已审核标准。调用方负责审核来源、Trace 访问权限和回放环境。 */
export function compareCapabilityRuns(input: ComparisonInput & { executions?: undefined }): CapabilityComparison;
export function compareCapabilityRuns(
  input: ComparisonInput & { executions: readonly CapabilityExecution[] },
): CapabilityComparison<BusinessCapabilityCheck>;
export function compareCapabilityRuns(input: ComparisonInput): CapabilityComparison<CapabilityCheck | BusinessCapabilityCheck>;
export function compareCapabilityRuns({
  candidate, reviews, rule, before, after, executions,
}: ComparisonInput): CapabilityComparison<CapabilityCheck | BusinessCapabilityCheck> {
  if (!candidate || !reviews?.length) return { outcome: 'not-reviewed' };
  const { id } = candidate;
  const standard = snapshotRule(rule);
  if (!standard || typeof id !== 'string') return { outcome: 'not-reviewed' };
  const reviewId = reviewKey(id, standard);
  const decisions: FeedbackReview[] = [];
  for (const review of reviews) {
    if (!review || review.candidateId !== id) continue;
    if (review.reviewId !== reviewId) return { outcome: 'not-reviewed' };
    decisions.push({ candidateId: id, status: review.status, reviewerId: review.reviewerId });
  }
  if (!decisions.length) return { outcome: 'not-reviewed' };
  const { runId, agentName, example, sources, status } = candidate;
  const [approved] = confirmedFeedbackCases([{ id, runId, agentName, example, sources, status }], decisions);
  if (!approved) return { outcome: 'not-reviewed' };

  if (before?.runId !== runId || !hasText(after?.runId) || after.runId === before.runId) return { outcome: 'incomparable' };
  if (!standard.business && executions !== undefined) return { outcome: 'incomparable' };
  const pair = standard.business && executionPair(executions, standard.capabilityId, runId, after.runId);
  if (standard.business && !pair) return { outcome: 'incomparable' };
  // 两棵委派树不能借用彼此的运行 ID。
  const runIds = pair && new Set(pair.keys());
  const first = checkRun(before, approved, standard, pair?.get(runId), runIds);
  const second = checkRun(after, approved, standard, pair?.get(after.runId), runIds);
  if (!first || !second || first.attempt.revision === second.attempt.revision) return { outcome: 'incomparable' };

  const passed = second.verdict === 'passed';
  return {
    outcome: first.verdict === 'passed' ? (passed ? 'still-passed' : 'regression') : (passed ? 'fixed' : 'still-failed'),
    reviewId, before: first, after: second,
  };
}
