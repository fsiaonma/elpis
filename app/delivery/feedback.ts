import type { confirmDeliveryRepair } from './repair';

interface FeedbackScope {
  app: string;
  scope: string;
  capability: string;
  revision: string;
}
export interface FeedbackRef extends FeedbackScope { runId: string }
export interface IssueReview {
  reviewer: string;
  author: string;
  issue: string;
  evidence: string;
  decision: 'confirmed' | 'rejected';
}
export interface ReviewedIssue extends FeedbackScope {
  issue: string;
  runs: string[];
  evidence: string[];
}

const named = (v: unknown) => typeof v === 'string' && !!v.trim();

/** Each input represents one authorized review queue reference, never user text.
 * Load decisions from the independent review store, not the model or the submitting caller. */
export function triageDeliveryFeedback(refs: readonly FeedbackRef[], allow: (r: FeedbackRef)=>boolean,
  review: (r: FeedbackRef)=>IssueReview | null) {
  const seen = new Set<string>();
  const issues = new Map<string,ReviewedIssue>();
  const counts = {raw:refs.length,duplicate:0,denied:0,unknown:0,rejected:0,confirmed:0};
  for (const ref of refs) {
    const {app,scope,capability,revision,runId} = ref;
    const scopeKey = [app,scope,capability,revision];
    if (![...scopeKey,runId].every(named)) { counts.unknown++; continue; }
    if (allow(ref)!==true) { counts.denied++; continue; }
    const key = JSON.stringify([...scopeKey,runId]);
    if (seen.has(key)) { counts.duplicate++; continue; }
    seen.add(key);
    const decision = review(ref);
    if (!decision || ![decision.reviewer,decision.author,decision.issue,decision.evidence].every(named)
      || decision.author===decision.reviewer) { counts.unknown++; continue; }
    if (decision.decision==='rejected') { counts.rejected++; continue; }
    if (decision.decision!=='confirmed') { counts.unknown++; continue; }
    const issueKey = JSON.stringify([...scopeKey,decision.issue]);
    const item: ReviewedIssue = issues.get(issueKey) ?? {app,scope,capability,revision,
      issue:decision.issue,runs:[],evidence:[]};
    item.runs.push(runId);
    item.evidence.push(decision.evidence);
    issues.set(issueKey,item);
    counts.confirmed++;
  }
  return {counts,issues:[...issues.values()]};
}

export interface DeliveryChange {
  issue: ReviewedIssue;
  repair: ReturnType<typeof confirmDeliveryRepair>;
  replay: 'recommend' | 'exercise' | 'block' | 'hold';
  candidate: string;
  owner: string;
  risk: string;
  window: string;
  rollback: string;
}

/** Advisory only. No release, model switch, contact or automatic approval. */
export function reviewDeliveryChange(change: DeliveryChange, follow?: {
  revision: string; regression: boolean; issues: readonly ReviewedIssue[];
}) {
  const {issue,repair,replay,candidate,owner,risk,window,rollback} = change;
  const hold = {action:'hold'} as const;
  if (repair.state!=='verified' || repair.revision!==candidate || repair.baseline!==issue.revision ||
    repair.capability!==issue.capability || !issue.runs.some((id,i)=>id===repair.runId && issue.evidence[i]===repair.reviewId) ||
    ![candidate,owner,risk,window,rollback].every(named) || issue.revision===candidate ||
    !['recommend','exercise'].includes(replay)) return hold;
  const proposal = {issue:issue.issue,from:issue.revision,candidate,owner,risk,window,rollback,replay};
  if (!follow) return {action:replay==='exercise'?'propose-exercise':'propose',proposal};
  if (follow.revision!==candidate || typeof follow.regression!=='boolean') return hold;
  const recurring = follow.issues.some(i=>i.app===issue.app && i.scope===issue.scope &&
    i.capability===issue.capability && i.revision===candidate && i.issue===issue.issue);
  return {action:recurring || !follow.regression?'withdraw':'keep-observing',recurring,proposal};
}
