import { isDeepStrictEqual } from 'node:util';
import type { CheckKind } from './checks';

interface CheckId { rule: string; kind: CheckKind }
export interface DeliveryPlan { id: string; checks: readonly CheckId[]; gaps: readonly string[] }
export interface DeliveryExpectation extends CheckId { value: unknown }
export interface DeliveryResult extends DeliveryExpectation {
  id: string;
  revision: string;
  count: number;
  passed: boolean;
}
export interface DeliveryReview {
  id: string;
  revision: string;
  ruleVersion: string;
  reviewId: string;
  reviewer: string;
  expectations: readonly DeliveryExpectation[];
}

const key = (c: CheckId) => JSON.stringify([c.rule,c.kind]);

/** Bind loadReview on the server to an independent, approved record for this scope.
 * A caller's projection alone is never evidence of review. No facts enter diagnostics. */
export function assessDelivery(plan: DeliveryPlan, revision: string,
  reviewed: readonly DeliveryExpectation[] | null, actual: readonly DeliveryResult[],
  loadReview?: (id: string, revision: string) => DeliveryReview | null) {
  const gaps = [...plan.gaps];
  let approval: DeliveryReview | null;
  try { approval = loadReview?.(plan.id,revision) ?? null; } catch { approval = null; }
  if (!approval || approval.id !== plan.id || approval.revision !== revision ||
      ![approval.ruleVersion,approval.reviewId,approval.reviewer,plan.id,revision]
        .every(v=>typeof v === 'string' && v.trim()) || !Array.isArray(approval.expectations)) {
    gaps.push('review');
    approval = null;
  }
  const required = approval?.expectations ?? [];
  const projection = reviewed ?? required;
  const scope = new Map([...plan.checks,...required].map(c=>[key(c),c]));
  const failed: CheckId[] = [];
  const missing: CheckId[] = [];
  for (const {rule,kind} of scope.values()) {
    const matches = (row: CheckId) => row.rule === rule && row.kind === kind;
    const specs = required.filter(matches);
    const projected = projection.filter(matches);
    const rows = actual.filter(matches);
    const [row] = rows;
    const expected = specs[0]?.value;
    const comparable = specs.length === 1 && expected !== undefined && rows.length === 1 &&
      row.id === plan.id && row.revision === revision && Number.isSafeInteger(row.count) && row.count > 0 &&
      typeof row.passed === 'boolean' && row.value !== undefined;
    if (!rule?.trim() || !kind || !comparable || plan.checks.filter(matches).length !== 1 ||
      projected.length !== 1 || !isDeepStrictEqual(projected[0].value,expected) ||
      row === projected[0] || row === specs[0] || (expected !== null && typeof expected === 'object' &&
        (row.value === expected || row.value === projected[0].value))) {
      missing.push({rule,kind});
    }
    if (comparable && (!row.passed || !isDeepStrictEqual(row.value,expected))) failed.push({rule,kind});
  }
  const incomplete = !scope.size || missing.length || gaps.length ||
    projection.length !== scope.size || actual.length !== scope.size;
  return { state: failed.length ? 'failed' as const : incomplete ? 'incomplete' as const : 'passed' as const,
    failed, missing, gaps };
}
