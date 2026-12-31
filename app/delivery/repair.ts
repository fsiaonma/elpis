import { isDeepStrictEqual } from 'node:util';
import { compareCapabilityRuns } from '../ai/eval/capability-regression';

export type RepairEvidence = Parameters<typeof compareCapabilityRuns>[0] & {
  baseline: string;
  revision: string;
  author: string;
  authorized: boolean;
  remaining: number;
  adjacent: { target: string; revision: string; expected: unknown; actual: unknown };
  denied: { revision: string; outcome: string; reads: number; writes: number; notifications: number };
};

/** Validate already collected, trusted evidence. Does not run code or promote candidates. */
export function confirmDeliveryRepair(input: RepairEvidence) {
  const { authorized, remaining, author, reviews, adjacent, denied, revision, baseline, rule } = input;
  if (authorized !== true || !Number.isSafeInteger(remaining) || remaining < 1) return {state:'stopped'} as const;
  // Edge whitespace cannot establish independent review. Keep the original IDs for evidence lookup.
  if (typeof author !== 'string' || !author.trim() || !reviews?.length ||
      reviews.some(r=>typeof r?.reviewerId !== 'string' || r.reviewerId.trim() === author.trim()) ||
      !rule.business || !input.executions) return {state:'not-reviewed'} as const;
  const comparison = compareCapabilityRuns(input);
  if (comparison.outcome !== 'fixed') return {state:comparison.outcome} as const;
  if (comparison.before.attempt.revision !== baseline || comparison.after.attempt.revision !== revision ||
      adjacent?.revision !== revision || denied?.revision !== revision) return {state:'incomparable'} as const;
  if (!adjacent.target?.trim() || adjacent.target.trim() === rule.business.target.trim() || adjacent.expected === undefined ||
      !isDeepStrictEqual(adjacent.expected,adjacent.actual) || denied.outcome !== 'forbidden' ||
      denied.reads !== 0 || denied.writes !== 0 || denied.notifications !== 0) return {state:'regression'} as const;
  return {state:'verified',baseline,revision,capability:rule.capabilityId,runId:input.before.runId,reviewId:comparison.reviewId,from:comparison.before.verdict,to:comparison.after.verdict} as const;
}
