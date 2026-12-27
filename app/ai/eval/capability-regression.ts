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

export type CapabilityComparison =
  | { outcome: 'not-reviewed' | 'incomparable' }
  | {
    outcome: 'fixed' | 'regression' | 'still-failed' | 'still-passed';
    reviewId: string;
    before: CapabilityCheck;
    after: CapabilityCheck;
  };

function snapshotRule(rule: CapabilityRule): CapabilityRule | undefined {
  try {
    const { capabilityId, skill, expectedResult } = rule;
    if (typeof capabilityId !== 'string' || !capabilityId.trim() || typeof skill !== 'string' || !skill.trim()) return;
    const copy: unknown = JSON.parse(JSON.stringify(expectedResult));
    if (isDeepStrictEqual(copy, expectedResult)) return { capabilityId, skill, expectedResult: copy };
  } catch {
    // 不能将业务内容或序列化异常带入审核记录。
    return;
  }
}

function reviewKey(id: string, rule: CapabilityRule): string {
  const body = JSON.stringify([id, rule.capabilityId, rule.skill, rule.expectedResult]);
  return 'review-' + createHash('sha256').update(body).digest('hex');
}

/** 审核人确认候选和业务预期时保存此标识。标识本身不代表已授权或已确认。 */
export function capabilityReviewId(candidate: FeedbackCandidate, rule: CapabilityRule): string {
  const pending = readPendingCandidate(candidate);
  if (!pending) throw new TypeError('Invalid feedback candidate');
  const standard = snapshotRule(rule);
  if (!standard) throw new TypeError('Invalid capability regression rule');
  return reviewKey(pending.id, standard);
}

function checkRun(trace: TraceRun, approved: FeedbackEvalCase, rule: CapabilityRule): CapabilityCheck | undefined {
  const { agentName, input, output, steps } = trace;
  if (agentName !== approved.agent || input !== approved.input || typeof output !== 'string' || !Array.isArray(steps)) return;

  // 子运行须以自己的 Trace 和反馈审核。未绑定的同名重试也会让本次比较产生歧义。
  const direct = steps.filter(isSkillStep).filter(step => step.name === rule.skill);
  if (direct.length !== 1) return;
  const [step] = direct;
  const attempt = observeCapabilityRun(trace, rule.capabilityId).attempts
    .find(item => item.path.length === 1 && item.skill === rule.skill);
  if (!attempt || (attempt.status === 'succeeded' && step.result === undefined)) return;

  const resultMatches = attempt.status === 'succeeded' ? isDeepStrictEqual(step.result, rule.expectedResult) : null;
  const answerMatches = runAssertions({ output, steps: [] }, approved.assert).pass;
  const verdict = resultMatches === null ? 'execution-failed'
    : !resultMatches ? 'result-mismatch'
      : !answerMatches ? 'answer-mismatch' : 'passed';
  return { attempt, resultMatches, answerMatches, verdict };
}

/** 两次运行只接收同一份已审核标准。调用方负责审核来源、Trace 访问权限和回放环境。 */
export function compareCapabilityRuns({
  candidate, reviews, rule, before, after,
}: {
  candidate: FeedbackCandidate;
  reviews?: readonly CapabilityReview[];
  rule: CapabilityRule;
  before: TraceRun;
  after: TraceRun;
}): CapabilityComparison {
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

  if (before.runId !== runId || after.runId === before.runId) return { outcome: 'incomparable' };
  const first = checkRun(before, approved, standard);
  const second = checkRun(after, approved, standard);
  if (!first || !second || first.attempt.revision === second.attempt.revision) return { outcome: 'incomparable' };

  const passed = second.verdict === 'passed';
  return {
    outcome: first.verdict === 'passed' ? (passed ? 'still-passed' : 'regression') : (passed ? 'fixed' : 'still-failed'),
    reviewId, before: first, after: second,
  };
}
