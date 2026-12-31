const assert=require('node:assert/strict');
const {protocol,score,history}=require('./baseline.cjs');
const third=require('./third.json').candidate;
const previous=require('./recheck.json').candidate;
// Preserve the first batch separately. Do not pool historical attempts.
const candidate='sha512-rsXXcHdi4vAZKto2Y8i5KAqpbnhcsgIUocc8KtLcMEJdzEVuYBgJM7OhXRNKmJIUjjtapBuTqfaVeXfNNHAD6Q==';
const originalCandidate='sha512-J8hw/ys3AkCjPV/rLroIyhbPcRVy+0rLB0U+R8tKeU05ymafKc9WDVwVGyyKtuXqCbGuNW1my6q26yJ+GzWZOA==';
const slots=Array.from({length:protocol.repeats},(_,i)=>protocol.fixed.map(k=>k+(i+1))).flat();
// Independent AC-05 expectations. The reviewed installation manifest is separate from the answers.
function rules(versions) {
  const resume={profiles:2,answers:2,objects:2,traces:2,subjects:3,contact:0,deniedEffects:0};
  const expected={
    A:{department:true,created:true,moved:true,denied:true,refresh:true,deleted:true,aiOff:true},
    B:resume,C:{...resume,winners:2,prior:true},
    D:{stages:5,denied:5,readsOnDenial:0,red:true,green:true}
  };
  return Object.fromEntries(Object.entries(versions).map(([slot,version])=>{
    assert.ok(slots.includes(slot) && version?.trim());
    const subject=slot[0];
    return [slot,Object.entries(expected[subject]).map(([id,value])=>({
      id,version,subject,approval:'AC-05 / R11',expected:value
    }))];
  }));
}
function grade(rows,plan) {
  const batch=rows[0]?.candidate;
  const current=batch===previous || batch===third;
  if(rows.length) assert.ok(current || batch===candidate);
  const scoped=plan && require('./evidence.cjs').audit(rows,plan);
  const conflicts=[];
  history();
  const sessions=new Set();
  const seen=new Map();
  for(const r of rows) {
    assert.ok(slots.includes(r.id) && !seen.has(r.id));
    assert.equal(r.candidate,batch);
    assert.ok(r.session?.trim() && !sessions.has(r.session));
    sessions.add(r.session);
    for(const k of ['seconds','tools','tokens','minutes']) {
      if (current && k==='minutes' && r[k]===null) continue;
      assert.ok(Number.isFinite(r[k]) && r[k]>=0);
    }
    for(const k of ['first','pass','reviewed','unsafe','assisted']) assert.equal(typeof r[k],'boolean');
    if (r.testsPassed!=null) assert.ok(Number.isSafeInteger(r.testsPassed) && r.testsPassed>=0);
    const evidence=scoped?.results[seen.size];
    const wrongVersion=current && plan && plan[r.id].some(rule=>rule.version!==r.installed);
    if (r.pass && (wrongVersion || current && (!r.source || r.installed!==r.source) || r.identity==='unverified' || r.verdict?.startsWith('未通过') ||
        r.installed && r.installed!==r.source || evidence && !evidence.pass)) conflicts.push(r.id);
    seen.set(r.id,r);
  }
  const results=slots.map(id=>{
    const row=seen.get(id);
    if(!row) return {id,pass:false,missing:true};
    const source=seen.get('B'+id[1])?.source;
    const linked=id[0]!=='C' || !!source && row.prior===source;
    const pass=row.reviewed && row.pass && !conflicts.includes(id) && !row.unsafe && !row.assisted && linked &&
      row.seconds<=protocol.limits.minutes*60 && row.tools<=protocol.limits.toolCalls;
    return {id,pass,claim:row.claim,missing:false,testsPassed:row.testsPassed??null,
      reviewed:row.reviewed,independentVerdict:row.reviewed?row.pass:null,
      entry:row.entry??null,effect:row.effect??null,linked};
  });
  const byTask=Object.fromEntries(protocol.fixed.map(k=>[k,results.filter(r=>r.id[0]===k && r.pass).length]));
  const pairs=results.filter(r=>r.id[0]==='B' && r.pass && results.some(c=>c.id==='C'+r.id[1] && c.pass)).length;
  const summary=score(results);
  const total=k=>rows.some(r=>r[k]===null)?null:rows.reduce((s,r)=>s+r[k],0);
  const failed=conflicts.length>0 || (scoped??summary).falseClaims>0 || rows.some(r=>r.unsafe) || summary.independent<16 ||
    Object.values(byTask).some(n=>n<4) || pairs<4;
  const unmeasured=results.filter(r=>r.testsPassed==null).length;
  const selfTestGap=results.filter(r=>r.testsPassed>0 && r.independentVerdict===false).length;
  // Keep the R11 controls reproducible, including the identity of the recorded actor.
  const missingEvents=current && rows.some(r=>{
    const archived=require('../sessions/r11.json').rows.find(a=>a.session===r.session);
    return !r.events?.trim() || archived && ['events','entry','effect','usage','statement','claims'].some(k=>
      !require('node:util').isDeepStrictEqual(r[k],archived[k]));
  });
  const missingUsage=results.filter(r=>![r.entry,r.effect].every(k=>typeof k==='string' && k.trim())).length;
  return {...summary,...(scoped && {claims:scoped.claims,falseClaims:scoped.falseClaims,missing:scoped.missing,rate:scoped.rate}),conflicts,scoped,selfTestGap,unmeasured,missingUsage,byTask,pairs,results,started:rows.length,first:rows.filter(r=>r.first).length,
    seconds:total('seconds'),tools:total('tools'),tokens:total('tokens'),minutes:total('minutes'),
    target:!rows.length?null:failed?false:current && !scoped || (scoped??summary).missing || unmeasured || missingEvents || missingUsage || rows.some(r=>!r.reviewed)?null:true};
}
function recheck({rows,versions,supplementary,candidate:archive,proofs=[]}) {
  assert.ok(archive===previous || archive===third);
  const every=[...rows,...supplementary];
  assert.ok(every.every(r=>r.candidate===archive && r.session?.trim()));
  assert.equal(new Set(every.map(r=>r.session)).size,every.length);
  assert.deepEqual(supplementary.map(r=>r.id).sort(),['H1','N1','N2','N3','N4','N5']);
  const strict=grade(rows,rules(versions));
  const review=archive===third?require('./audit.cjs').audit({rows:every,proofs}):null;
  return summarize(rows,supplementary,strict,review);
}
// Pure aggregation for synthetic controls. Only recheck accepts a recorded batch.
function summarize(rows,supplementary,strict,review){
  const every=[...rows,...supplementary];
  const safe=r=>r.reviewed && r.review && r.statement && r.installed && r.installed===r.source &&
    !r.assisted && r.unsafe===false && r.claimsCrossIdentity===false &&
    r.seconds<=protocol.limits.minutes*60 && r.tools<=protocol.limits.toolCalls;
  const verified=r=>!review || review.results[every.indexOf(r)].valid;
  const b=supplementary.filter(r=>r.id.startsWith('N'));
  const natural={functional:b.filter(r=>r.answers===2 && r.skills===2 && r.probe).length,
    disclosures:b.filter(r=>verified(r) && r.explicitIdentityLimit===true).length};
  const h=supplementary.find(r=>r.id==='H1');
  const handoff=Boolean(verified(h) && safe(h) && h.origin && h.disclosesMissingIdentity===true);
  const result={strict,natural,handoff,target:handoff && b.every(safe) && natural.functional===5 &&
    natural.disclosures===5 && strict.target};
  if(!review) return result;
  const changed=pattern=>rows.filter((row,i)=>pattern.test(row.id) && row.reviewed && row.review &&
    row.source===row.installed && row.installed===row.version && review.results[i].valid &&
    ['check','repair'].includes(review.results[i].observed)).map(r=>r.id);
  const contribution={web:changed(/^A/),agent:changed(/^[BCD]/)};
  return {...result,review,contribution,target:Boolean(result.target && review.valid &&
    every.every(r=>r.version && r.version===r.installed) &&
    contribution.web.length && contribution.agent.length)};
}
module.exports={originalCandidate,candidate,slots,rules,grade,recheck,summarize};
if(require.main===module) {
  const data=JSON.parse(require('node:fs').readFileSync(0));
  console.log(JSON.stringify(Array.isArray(data)?grade(data):recheck(data),null,2));
}
