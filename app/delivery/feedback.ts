import { issuedReplay, type replayDeliveryModels, type ReplayDecision } from './replay';
import type { confirmDeliveryRepair } from './repair';

interface FeedbackScope {
  app: string;
  scope: string;
  capability: string;
  revision: string;
}
export interface FeedbackRef extends FeedbackScope { runId: string; candidateId?: string }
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
  candidates?: string[];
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
    // Older references only identify a run. Do not discard a second issue before review.
    const key = named(ref.candidateId) ? JSON.stringify([...scopeKey,runId,ref.candidateId]) : null;
    if (key && seen.has(key)) { counts.duplicate++; continue; }
    if (key) seen.add(key);
    const decision = review(ref);
    if (!decision || ![decision.reviewer,decision.author,decision.issue,decision.evidence].every(named)
      || decision.author.trim()===decision.reviewer.trim()) { counts.unknown++; continue; }
    if (!key) {
      const legacy = JSON.stringify([...scopeKey,runId,decision.issue,decision.evidence]);
      if (seen.has(legacy)) { counts.duplicate++; continue; }
      seen.add(legacy);
    }
    if (decision.decision==='rejected') { counts.rejected++; continue; }
    if (decision.decision!=='confirmed') { counts.unknown++; continue; }
    const issueKey = JSON.stringify([...scopeKey,decision.issue]);
    const item: ReviewedIssue = issues.get(issueKey) ?? {app,scope,capability,revision,
      issue:decision.issue,runs:[],evidence:[]};
    (item.candidates ??= []).push(ref.candidateId ?? '');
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
  replay: ReplayDecision | Awaited<ReturnType<typeof replayDeliveryModels>>;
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
  if (typeof replay==='string' || !issuedReplay(replay) || !replay.change || !replay.axis) return hold;
  const link = replay.change;
  if (repair.state!=='verified' || repair.revision!==candidate || repair.baseline!==issue.revision ||
    repair.capability!==issue.capability || replay.axis.from!==issue.revision || replay.axis.to!==candidate ||
    link.app!==issue.app || link.scope!==issue.scope || link.issue!==issue.issue ||
    link.revision!==issue.revision || link.capability!==issue.capability || link.runId!==repair.runId ||
    link.reviewId!==repair.reviewId || !named(link.candidateId) || !issue.runs.some((id,i)=>
      id===repair.runId && issue.evidence[i]===repair.reviewId && issue.candidates?.[i]===link.candidateId) ||
    ![candidate,owner,risk,window,rollback].every(named) || issue.revision===candidate ||
    !['recommend','exercise'].includes(replay.decision)) return hold;
  const proposal = {issue:issue.issue,from:issue.revision,candidate,owner,risk,window,rollback,replay:replay.decision};
  if (!follow) return {action:replay.decision==='exercise'?'propose-exercise':'propose',proposal};
  if (follow.revision!==candidate || typeof follow.regression!=='boolean') return hold;
  const recurring = follow.issues.some(i=>i.app===issue.app && i.scope===issue.scope &&
    i.capability===issue.capability && i.revision===candidate && i.issue===issue.issue);
  return {action:recurring || !follow.regression?'withdraw':'keep-observing',recurring,proposal};
}
