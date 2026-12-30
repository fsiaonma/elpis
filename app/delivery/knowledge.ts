export interface DeliveryFact {
  capability: string;
  key: string;
  version: number;
  replaces?: number;
  from: number;
  until?: number; // exclusive business revision
  roles: readonly string[];
  source: string;
  owner: string;
  review: string;
  status: 'pending' | 'approved' | 'withdrawn';
  value: string;
  checks: readonly string[];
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
    const rows = history.filter(f=>f.capability===capability && f.key===key && f.roles.includes(role));
    const eligible = rows.filter(f=>Number.isSafeInteger(f.from) && f.from>0 && f.from<=revision);
    const active = eligible.filter(f=>f.until===undefined || Number.isSafeInteger(f.until) && f.until>revision);
    const [row] = active;
    if (active.length !== 1 || row.status !== 'approved' || !Number.isSafeInteger(row.version) ||
      row.version < 1 || !row.checks?.length || ![key,row.source,row.owner,row.review,row.value,...row.checks]
        .every(v=>typeof v === 'string' && v.trim()) ||
      eligible.some(other=>other !== row && (other.replaces===row.version || other.version>=row.version)) ||
      mayRead(row,query) !== true) {
      gaps.push(key);
      continue;
    }
    const {version,from,until,replaces,value,source,owner,review,checks} = row;
    facts.push({capability,key,version,from,until,replaces,value,source,owner,review,checks:[...checks]});
  }
  return {facts,gaps,checks:[...new Set(facts.flatMap(f=>f.checks))]};
}
