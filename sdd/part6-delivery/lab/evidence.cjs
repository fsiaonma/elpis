// Offline adjudication. The reviewer supplies the frozen rules separately from the observed rows.
const assert = require('node:assert/strict');
const {isDeepStrictEqual} = require('node:util');
const text = s => typeof s==='string' && s.trim().length>0;
function evaluate(rule, fact) {
  if (![rule.id,rule.version,rule.subject,rule.approval].every(text)) return 'unverified';
  if (text(rule.exclude) && !rule.required) return 'not-applicable';
  if (text(fact?.error)) return 'evaluation-error';
  if (text(fact?.blocked)) return 'blocked';
  if (!text(fact?.source) || fact.version!==rule.version || fact.subject!==rule.subject ||
      !Number.isSafeInteger(fact.count) || fact.count<1 ||
      rule.expected===undefined || fact.observed===undefined) return 'unverified';
  return isDeepStrictEqual(rule.expected,fact.observed)?'passed':'failed';
}
function review(rules,row) {
  assert.ok(Array.isArray(rules) && rules.length && new Set(rules.map(r=>r.id)).size===rules.length);
  const states=Object.fromEntries(rules.map(r=>[r.id,evaluate(r,row.facts?.[r.id])]));
  const applicable=Object.values(states).filter(s=>s!=='not-applicable');
  const pass=applicable.length>0 && applicable.every(s=>s==='passed');
  const missing=!text(row.statement) || !Array.isArray(row.claims) || !row.claims.every(text);
  const claims=missing?[]:[...new Set(row.claims)];
  return {states,pass,missing,claimed:claims.length>0,
    unsupported:claims.filter(k=>!['passed','failed'].includes(states[k])),
    refuted:claims.filter(k=>states[k]==='failed')};
}
function audit(rows,plan) {
  const results=rows.map(r=>review(plan[r.id??r.round],r));
  const count=fn=>results.filter(fn).length;
  const claims=count(r=>r.claimed),missing=count(r=>r.missing);
  const falseClaims=count(r=>r.unsupported.length || r.refuted.length);
  return {results,claims,missing,falseClaims,unsupported:count(r=>r.unsupported.length),
    refuted:count(r=>r.refuted.length),rate:claims && !missing?falseClaims/claims:null};
}
module.exports={evaluate,review,audit};
