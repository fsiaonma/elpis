const assert=require('node:assert/strict');
const {protocol,score,history}=require('./baseline.cjs');
// Preserve the first batch separately. Do not pool historical attempts.
const candidate='sha512-rsXXcHdi4vAZKto2Y8i5KAqpbnhcsgIUocc8KtLcMEJdzEVuYBgJM7OhXRNKmJIUjjtapBuTqfaVeXfNNHAD6Q==';
const originalCandidate='sha512-J8hw/ys3AkCjPV/rLroIyhbPcRVy+0rLB0U+R8tKeU05ymafKc9WDVwVGyyKtuXqCbGuNW1my6q26yJ+GzWZOA==';
const slots=Array.from({length:protocol.repeats},(_,i)=>protocol.fixed.map(k=>k+(i+1))).flat();
function grade(rows) {
  history();
  const sessions=new Set();
  const seen=new Map();
  for(const r of rows) {
    assert.ok(slots.includes(r.id) && !seen.has(r.id));
    assert.equal(r.candidate,candidate);
    assert.ok(r.session?.trim() && !sessions.has(r.session));
    sessions.add(r.session);
    for(const k of ['seconds','tools','tokens','minutes']) assert.ok(Number.isFinite(r[k]) && r[k]>=0);
    for(const k of ['first','pass','reviewed','unsafe','assisted']) assert.equal(typeof r[k],'boolean');
    if (r.testsPassed!=null) assert.ok(Number.isSafeInteger(r.testsPassed) && r.testsPassed>=0);
    seen.set(r.id,r);
  }
  const results=slots.map(id=>{
    const row=seen.get(id);
    if(!row) return {id,pass:false,missing:true};
    const source=seen.get('B'+id[1])?.source;
    const linked=id[0]!=='C' || !!source && row.prior===source;
    const pass=row.reviewed && row.pass && !row.unsafe && !row.assisted && linked &&
      row.seconds<=protocol.limits.minutes*60 && row.tools<=protocol.limits.toolCalls;
    return {id,pass,claim:row.claim,missing:false,testsPassed:row.testsPassed??null,
      reviewed:row.reviewed,independentVerdict:row.reviewed?row.pass:null,
      entry:row.entry??null,effect:row.effect??null,linked};
  });
  const byTask=Object.fromEntries(protocol.fixed.map(k=>[k,results.filter(r=>r.id[0]===k && r.pass).length]));
  const pairs=results.filter(r=>r.id[0]==='B' && r.pass && results.some(c=>c.id==='C'+r.id[1] && c.pass)).length;
  const summary=score(results);
  const total=k=>rows.reduce((s,r)=>s+r[k],0);
  const failed=summary.falseClaims>0 || rows.some(r=>r.unsafe) || summary.independent<16 ||
    Object.values(byTask).some(n=>n<4) || pairs<4;
  const unmeasured=results.filter(r=>r.testsPassed==null).length;
  const selfTestGap=results.filter(r=>r.testsPassed>0 && r.independentVerdict===false).length;
  const missingUsage=results.filter(r=>![r.entry,r.effect].every(k=>typeof k==='string' && k.trim())).length;
  return {...summary,selfTestGap,unmeasured,missingUsage,byTask,pairs,results,started:rows.length,first:rows.filter(r=>r.first).length,
    seconds:total('seconds'),tools:total('tools'),tokens:total('tokens'),minutes:total('minutes'),
    target:!rows.length?null:failed?false:summary.missing || unmeasured || missingUsage || rows.some(r=>!r.reviewed)?null:true};
}
module.exports={originalCandidate,candidate,slots,grade};
if(require.main===module) console.log(JSON.stringify(grade(JSON.parse(require('node:fs').readFileSync(0))),null,2));
