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

/** Expected facts must come from an independently reviewed source, never the test report.
 * Compare projected facts only. Don't include data or expected values in diagnostics. */
export function assessDelivery(plan: DeliveryPlan, revision: string,
  reviewed: readonly DeliveryExpectation[], actual: readonly DeliveryResult[]) {
  const key = (c: CheckId) => JSON.stringify([c.rule,c.kind]);
  const keys = new Set(plan.checks.map(key));
  const failed: CheckId[] = [];
  const missing: CheckId[] = [];
  for (const {rule,kind} of plan.checks) {
    const matches = (row: CheckId) => row.rule === rule && row.kind === kind;
    const specs = reviewed.filter(matches);
    const rows = actual.filter(matches);
    const [row] = rows;
    if (!rule?.trim() || !kind || specs.length !== 1 || specs[0].value === undefined ||
      rows.length !== 1 || row.id !== plan.id || row.revision !== revision ||
      !Number.isSafeInteger(row.count) || row.count <= 0 || typeof row.passed !== 'boolean' || row.value === undefined) {
      missing.push({rule,kind});
    } else if (!row.passed || !isDeepStrictEqual(row.value, specs[0].value)) {
      failed.push({rule,kind});
    }
  }
  const incomplete = !revision?.trim() || !plan.id?.trim() || !keys.size || keys.size !== plan.checks.length ||
    missing.length || plan.gaps.length || reviewed.length !== keys.size || actual.length !== keys.size;
  return { state: failed.length ? 'failed' as const : incomplete ? 'incomplete' as const : 'passed' as const,
    failed, missing, gaps: [...plan.gaps] };
}
