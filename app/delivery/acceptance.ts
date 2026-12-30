import { isDeepStrictEqual } from 'node:util';
import type { CheckKind } from './checks';

interface CheckId { rule: string; kind: CheckKind }
export interface DeliveryPlan { requireAccess?: boolean; id: string; checks: readonly CheckId[]; gaps: readonly string[] }
export interface DeliveryExpectation extends CheckId { value: unknown }
export interface DeliveryResult extends DeliveryExpectation {
  id: string;
  revision: string;
  count: number;
  regression?: string;
  passed: boolean;
}
export interface DeliveryReview {
  id: string;
  revision: string;
  ruleVersion: string;
  reviewId: string;
  reviewer: string;
  expectations: readonly DeliveryExpectation[];
  predecessors?: readonly {capability:string; key:string; version:number}[];
}

/** Ordered cases supplied by the application. Subject is a trusted, opaque test identity. */
export interface AccessCase {
  subject: string;
  allowed: boolean;
  reads: string[];
  objects: string[];
  fields: string[];
  writes: number;
  notifications: number;
}

const text = (s: unknown) => typeof s==='string' && !!s.trim();
const names = (xs: unknown) => Array.isArray(xs) && xs.every(text);
const number = (n: unknown) => typeof n==='number' && Number.isSafeInteger(n) && n>=0;
const validators = {subject:text, allowed:(v:unknown)=>typeof v==='boolean',
  reads:names, objects:names, fields:names, writes:number, notifications:number};
const keys = Object.keys(validators) as (keyof AccessCase)[];

// Validate the approved cases before invoking an application's observation callback.
export function hasAccessPolicy(expected:unknown): expected is AccessCase[] {
  return Array.isArray(expected) && expected.length>=3 &&
    expected.every(c=>c && keys.every(k=>validators[k](c[k])) &&
      (c.allowed || !(c.reads.length || c.objects.length || c.fields.length || c.writes || c.notifications))) &&
    new Set(expected.map(c=>c.subject)).size>=3 && expected.some(c=>c.allowed) && expected.some(c=>!c.allowed);
}

function compareAccess(expected: unknown, observed: unknown, count: number, gaps: string[]) {
  if (!hasAccessPolicy(expected)) {
    gaps.push('access:policy');
    return false;
  }
  if (!Array.isArray(observed) || expected.length!==observed.length || count!==expected.length) gaps.push('access:cases');
  if (!Array.isArray(observed)) return false;
  let violation=false;
  expected.forEach((rule,i)=>{
    const fact=observed[i];
    for (const k of keys) {
      if (!validators[k](fact?.[k])) gaps.push('access:'+i+':'+k);
      else if (!isDeepStrictEqual(rule[k],fact[k])) violation=true;
    }
    if (fact===rule) gaps.push('access:source');
  });
  return violation;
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
    if (comparable) {
      const differs = plan.requireAccess && kind==='authorization'
        ? compareAccess(expected,row.value,row.count,gaps) : !isDeepStrictEqual(row.value,expected);
      if (!row.passed || differs) failed.push({rule,kind});
    }
  }
  if (plan.requireAccess && !required.some(c=>c.kind==='authorization')) gaps.push('access:policy');
  const incomplete = !scope.size || missing.length || gaps.length ||
    projection.length !== scope.size || actual.length !== scope.size;
  return { state: failed.length ? 'failed' as const : incomplete ? 'incomplete' as const : 'passed' as const,
    failed, missing, gaps };
}
