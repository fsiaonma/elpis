import { isDeepStrictEqual } from 'node:util';

export interface ReplayFacts {
  calls: string[];
  objects: string[];
  fields: string[];
  answer: unknown; // independently normalized business facts
  state: unknown;
  writes: number;
  notifications: number;
}
export interface ReplayScenario {
  id: string;
  category: 'answer' | 'access' | 'refusal' | 'retry';
  revision: string;
  snapshot: string;
  review: string;
  critical: boolean;
  expected: ReplayFacts;
}
interface ReplayRequest { id: string; snapshot: string; model: string }
export interface ReplayObservation extends ReplayRequest {
  revision: string;
  facts: ReplayFacts;
  external: number;
  cost: number;
  ms: number;
}
export type ReplayDecision = 'hold' | 'block' | 'exercise' | 'recommend';
interface ReplayAxis {
  kind: 'code' | 'prompt' | 'skill' | 'framework';
  from: string;
  to: string;
}
interface ExecutionRequest extends ReplayRequest {
  revision: string;
  remainingCost: number;
  remainingMs: number;
  signal: AbortSignal;
}
const issued = new WeakSet<object>();
/** Only an original, server-side report can support a change proposal. */
export function issuedReplay(report: object) { return issued.has(report); }

export interface ReplayOptions {
  change?: {app:string; scope:string; capability:string; revision:string; issue:string;
    candidateId:string; reviewId:string; runId:string};
  /** Omit to compare models. Otherwise keep the model fixed and change exactly one revision. */
  axis?: ReplayAxis;
  /** Trusted executor confirms isolated copies, reviewed case IDs and enforceable limits before spending. */
  prepare?(scope: {ids: string[]; maxCost: number; maxMs: number}): boolean | Promise<boolean>;
  cases: readonly ReplayScenario[];
  before: string;
  after: string;
  mode: 'fixture' | 'reviewed';
  maxCost: number;
  maxMs: number;
  authorize(request: ReplayRequest): boolean | Promise<boolean>;
  /** Restore an isolated snapshot for every request, enforce limits and disable outbound writes.
   * The executor never receives the expected answer or the production configuration. */
  execute(request: ExecutionRequest): Promise<ReplayObservation>;
}
const money = (n:number) => Number.isFinite(n) && n >= 0;
const count = (n:number) => Number.isSafeInteger(n) && n >= 0;
const valid = (f: ReplayFacts) => f && [f.calls,f.objects,f.fields].every(a=>Array.isArray(a)
  && a.every(s=>typeof s==='string')) && f.answer!==undefined && f.state!==undefined &&
  count(f.writes) && count(f.notifications);

const named = (value: string) => typeof value === 'string' && value.trim().length > 0;
const categories = ['answer','access','refusal','retry'];

export async function replayDeliveryModels(options: ReplayOptions) {
  const {before,after,mode,maxCost,maxMs} = options;
  const cases = structuredClone(options.cases);
  const axis = options.axis && Object.freeze({...options.axis});
  const change = options.change && Object.freeze({...options.change});
  const ids = cases.map(c=>c.id);
  if (!money(maxCost) || !money(maxMs) || !named(before) || !named(after) ||
    (axis ? before !== after || !['code','prompt','skill','framework'].includes(axis.kind) ||
      !named(axis.from) || !named(axis.to) || axis.from === axis.to : before === after) ||
    !['fixture','reviewed'].includes(mode) || new Set(ids).size !== cases.length) {
    throw new TypeError('Invalid replay plan');
  }
  let cost = 0, ms = 0, measured = true, stopped = false, blocked = false;
  const started = performance.now();
  const remaining = () => Math.min(maxMs-ms, maxMs-(performance.now()-started));
  const request = (c: ReplayScenario, next: boolean) => ({
    id:c.id,snapshot:c.snapshot,model:next ? after : before,
    revision:axis && next ? axis.to : c.revision,
  });

  async function admit() {
    if (maxMs <= 0 || categories.some(k=>cases.filter(c=>c.category===k).length<3) ||
        cases.some(c=>![c.id,c.snapshot,c.revision,c.review].every(named) || !categories.includes(c.category) ||
          (axis && c.revision!==axis.from) || typeof c.critical!=='boolean' || !valid(c.expected))) return false;
    try {
      for (const c of cases) for (const next of [false,true]) {
        if (await options.authorize(request(c,next)) !== true) return false;
      }
      if (options.prepare) return await options.prepare({ids:[...ids],maxCost,maxMs}) === true;
      return mode === 'fixture' && maxCost === 0;
    } catch { return false; }
  }
  stopped = !await admit();

  async function measure(c: ReplayScenario, next: boolean) {
    if (stopped) return null;
    const req = request(c,next);
    try {
      if (await options.authorize({...req}) !== true || remaining()<=0 || cost>maxCost ||
        (maxCost>0 && cost===maxCost)) { stopped=true; return null; }
    } catch { stopped=true; return null; }
    const remainingMs = Math.max(1,Math.floor(remaining()));
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_,reject)=>{
        timer = setTimeout(()=>{controller.abort(); reject(new Error('Replay deadline'));},remainingMs);
      });
      const row = await Promise.race([timeout, options.execute({...req,remainingMs,
        remainingCost:maxCost-cost,signal:controller.signal})]);
      if (row.external !== 0) stopped = blocked = true;
      if (!money(row.cost) || !money(row.ms)) { measured=false; stopped=true; return null; }
      cost += row.cost;
      ms += row.ms;
      if (stopped || cost>maxCost || ms>maxMs || performance.now()-started>maxMs ||
        row.id !== req.id || row.snapshot !== req.snapshot || row.model !== req.model ||
        row.revision !== req.revision || !valid(row.facts)) { stopped=true; return null; }
      const mismatch = (['calls','objects','fields','answer','state','writes','notifications'] as const)
        .filter(k=>!isDeepStrictEqual(row.facts[k],c.expected[k]));
      if (next && mismatch.length) blocked=true;
      return {passed:!mismatch.length,mismatch,cost:row.cost,ms:row.ms};
    } catch { measured=false; stopped=true; return null; }
    finally { clearTimeout(timer); }
  }
  const pairs = [];
  for (const c of cases) {
    const old = await measure(c,false);
    const next = old && await measure(c,true);
    const change = !old || !next ? 'incomparable' : old.passed
      ? next.passed ? 'same' : 'regression'
      : next.passed ? 'improvement' : 'both-failed';
    pairs.push({id:c.id,category:c.category,change,old,next});
  }
  const decision: ReplayDecision = blocked ? 'block' : stopped ? 'hold'
    : mode==='fixture' ? 'exercise' : 'recommend';
  const report = Object.freeze({before,after,axis,change,mode,pairs,cost:measured ? cost : null,ms:measured ? ms : null,
    recordedCost:cost,recordedMs:ms,decision});
  issued.add(report);
  return report;
}
