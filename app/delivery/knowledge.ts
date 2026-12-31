export interface DeliveryFact {
  capability: string;
  key: string;
  version: number;
  /** Whole-key replacement by default. A narrower change needs an explicit reviewed scope. */
  replaces?: number;
  replacesRoles?: readonly string[];
  from: number;
  until?: number; // exclusive business revision
  roles: readonly string[];
  source: string;
  owner: string;
  review: string;
  status: 'pending' | 'approved' | 'withdrawn';
  value: string;
  checks: readonly string[];
  regression?: string;
}
export interface KnowledgeQuery {
  capability: string;
  role: string;
  revision: number;
  keys: readonly string[];
}

/** Resolve afresh against the application's current policy and history on every handoff or replay.
 * Authority to read a historical version must be granted today. No fallback to a superseded fact. */
export function readDeliveryKnowledge(query: KnowledgeQuery, history: readonly DeliveryFact[],
  mayRead: (fact: DeliveryFact, query: KnowledgeQuery) => boolean) {
  const { capability, revision, role } = query;
  const facts: Omit<DeliveryFact,'roles'|'status'>[] = [];
  const gaps: string[] = [];
  if (!Number.isSafeInteger(revision) || revision < 1 || !role.trim() || !capability.trim()) {
    throw new TypeError('Invalid business scope');
  }
  for (const key of new Set(query.keys)) {
    // Resolve supersession before projecting visible rows. A withdrawn or expired
    // replacement cannot silently re-enable an older, more permissive grant.
    const versions = history.filter(f=>f.capability===capability && f.key===key && f.status!=='pending'
      && !(f.from > revision));
    if (versions.some(f=>!Number.isSafeInteger(f.from) || f.from < 1 || !Number.isSafeInteger(f.version) ||
        (f.replaces !== undefined && (!Number.isSafeInteger(f.replaces) || f.replaces >= f.version)) ||
        (f.replacesRoles !== undefined && (f.replaces === undefined || !Array.isArray(f.replacesRoles) ||
          !f.replacesRoles.length || f.replacesRoles.some(r=>typeof r!=='string' || !r.trim()))))) {
      gaps.push(key);
      continue;
    }
    const eligible = versions.filter(f=>!f.replacesRoles || f.replacesRoles.includes(role));
    const replaced = new Set(eligible.map(f=>f.replaces));
    const active = eligible.filter(f=>!replaced.has(f.version) &&
      (f.until===undefined || Number.isSafeInteger(f.until) && f.until>revision));
    const [row] = active;
    if (active.length !== 1 || !row.roles.includes(role) || row.status !== 'approved' || !Number.isSafeInteger(row.version) ||
      row.version < 1 || !row.checks?.length || ![key,row.source,row.owner,row.review,row.value,...row.checks]
        .every(v=>typeof v === 'string' && v.trim()) ||
      eligible.some(other=>other !== row && (other.replaces===row.version || other.version>=row.version)) ||
      mayRead(row,query) !== true) {
      gaps.push(key);
      continue;
    }
    const {version,from,until,replaces,value,source,owner,review,checks,regression} = row;
    facts.push({capability,key,version,from,until,replaces,value,source,owner,review,checks:[...checks],...(regression ? {regression} : {})});
  }
  return {facts,gaps,checks:[...new Set(facts.flatMap(f=>f.checks))]};
}
