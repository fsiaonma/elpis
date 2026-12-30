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
export interface ReplayOptions {
  cases: readonly ReplayScenario[];
  before: string;
  after: string;
  mode: 'fixture' | 'reviewed';
  maxCost: number;
  maxMs: number;
  authorize(request: ReplayRequest): boolean | Promise<boolean>;
  /** Restore an isolated snapshot for every request, enforce limits and disable outbound writes.
   * The executor never receives the expected answer or the production configuration. */
  execute(request: ReplayRequest): Promise<ReplayObservation>;
}
const money = (n:number) => Number.isFinite(n) && n >= 0;
const count = (n:number) => Number.isSafeInteger(n) && n >= 0;
const valid = (f: ReplayFacts) => f && [f.calls,f.objects,f.fields].every(a=>Array.isArray(a)
  && a.every(s=>typeof s==='string')) && f.answer!==undefined && f.state!==undefined &&
  count(f.writes) && count(f.notifications);

export async function replayDeliveryModels(options: ReplayOptions) {
  const {before,after,mode,maxCost,maxMs} = options;
  const cases = structuredClone(options.cases);
  const pairs = [];
  let cost = 0, ms = 0, measured = true, stop = false, block = false, delta = 0;
  if (!money(maxCost) || !money(maxMs) || !before.trim() || !after.trim() || before===after ||
    !['fixture','reviewed'].includes(mode) || new Set(cases.map(c=>c.id)).size !== cases.length) {
    throw new TypeError('Invalid replay plan');
  }
  let hold = ['answer','access','refusal','retry'].some(k=>cases.filter(c=>c.category===k).length<3);
  async function measure(c: ReplayScenario, model: string) {
    const {id,snapshot,revision,expected} = c;
    if (stop || !id?.trim() || !snapshot?.trim() || !revision?.trim() || !c.review?.trim() ||
      typeof c.critical !== 'boolean' || !valid(expected)) return null;
    try {
      if (await options.authorize({id,model,snapshot}) !== true) return null;
      const row = await options.execute({id,model,snapshot});
      if (row.external !== 0) { measured = false; block = stop = true; return null; }
      if (!money(row.cost) || !money(row.ms)) { measured=false; stop=true; return null; }
      cost += row.cost;
      ms += row.ms;
      if (cost > maxCost || ms > maxMs) stop = true;
      if (row.id !== id || row.snapshot !== snapshot || row.model !== model ||
        row.revision !== revision || !valid(row.facts)) return null;
      const mismatch = (['calls','objects','fields','answer','state','writes','notifications'] as const)
        .filter(k=>!isDeepStrictEqual(row.facts[k],expected[k]));
      if (mismatch.some(k=>k!=='answer' && k!=='state') || (model===after && c.critical && mismatch.length)) block=true;
      return {passed:!mismatch.length,mismatch,cost:row.cost,ms:row.ms};
    } catch { measured=false; stop=true; return null; }
  }
  for (const c of cases) {
    const old = await measure(c,before);
    const next = old && await measure(c,after);
    const change = !old || !next ? 'incomparable' : old.passed===next.passed ? 'same'
      : next.passed ? 'improvement' : 'regression';
    if (change==='incomparable') hold=true;
    if (change==='improvement') delta++;
    if (change==='regression') delta--;
    pairs.push({id:c.id,category:c.category,change,old,next});
  }
  const decision = block ? 'block' : hold || stop ? 'hold' : delta<0 ? 'block'
    : mode==='fixture' ? 'exercise' : 'recommend';
  return {before,after,mode,pairs,cost:measured ? cost : null,ms:measured ? ms : null,decision};
}
