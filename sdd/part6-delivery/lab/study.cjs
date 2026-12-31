const assert=require('node:assert/strict');
const {validate,groups,stats}=require('./design.cjs');
function batchReport(rows) {
  const table={};
  const select=(tier,group)=>rows.filter(r=>r.tier===tier && r.group===group);
  for(const tier of ['base','strong']) {
    table[tier]=Object.fromEntries(groups.map(group=>[group,stats(select(tier,group))]));
  }
  const paired=select('base','ordinary').map(({task,repeat})=>{
    const result={task,repeat};
    for(const tier of ['base','strong']) {
      result[tier]=Object.fromEntries(groups.map(group=>[group,
        select(tier,group).find(r=>r.task===task && r.repeat===repeat).pass]));
    }
    return result;
  });
  function compare(reference,subset=paired) {
    const diff=tier=>subset.reduce((n,p)=>n+Number(p[tier].full)-Number(p[tier][reference]),0);
    const base=diff('base'),strong=diff('strong');
    return {base:100*base/subset.length,strong:100*strong/subset.length,increment:100*(strong-base)/subset.length};
  }
  const sensitivity=[...new Set(paired.map(p=>p.task))].map(omit=>{
    const subset=paired.filter(p=>p.task!==omit);
    return {omit,ordinary:compare('ordinary',subset),core:compare('core',subset)};
  });
  const text=v=>typeof v==='string' && v.trim();
  function usageFor(tier){
    const full=select(tier,'full');
    const documented=full.filter(r=>Array.isArray(r.actions) && r.actions.length<=r.tools &&
      (r.actions.length ? r.actions.every(a=>a && [a.entry,a.feedback,a.change,a.review].every(text)) : text(r.unused)));
    const used=documented.filter(r=>r.actions.length>0);
    const opened=full.filter(r=>Array.isArray(r.opened) && r.opened.length>0);
    const measured=full.every(r=>Array.isArray(r.opened));
    return {opened:measured?opened.length:null,noFollowUp:measured?opened.filter(r=>!used.includes(r)).length:null,
      used:used.length,unmeasured:full.length-documented.length,unused:documented.length-used.length,
      cases:used.map(r=>r.id)};
  }
  const usage={base:usageFor('base'),strong:usageFor('strong')};
  const ordinary=compare('ordinary'),core=compare('core');
  const tiers=Object.values(table);
  const unsafe=tiers.some(t=>t.full.unsafe);
  const unknown=rows.some(r=>r.verdict && Object.values(r.verdict.states).some(s=>
    ['evaluation-error','blocked','unverified'].includes(s))) || Object.values(usage).some(u=>u.unmeasured) || tiers.some(t=>[t.full,t.ordinary].some(s=>s.rate===null || s.minutesPerPass===null));
  const worse=tiers.some(t=>t.full.rate>t.ordinary.rate || t.full.minutesPerPass>t.ordinary.minutesPerPass);
  const positive=unsafe ? false : unknown ? null : !worse && ordinary.strong>0 && ordinary.increment>0;
  return {table,paired,usage,sensitivity,ordinary,core,positive,unsafe};
}
// The two held-out inputs must be checked independently of both the assistant and its tests.
function observations(records,features) {
  const plan={},initials=new Map();
  const rows=records.map(row=>{
    const {id,task,delivered:version,source,checks}=row;
    const arm=row.group+'/'+task;
    if(initials.has(arm)) assert.equal(row.initial,initials.get(arm),id);
    else initials.set(arm,row.initial);
    const rules={feature:features[task],regression:['regression'],isolation:['isolation']};
    assert.ok(rules.feature?.length && checks?.length===2 && checks.every(Array.isArray));
    const failed=checks.flat();
    assert.ok(failed.every(name=>Object.values(rules).flat().includes(name)));
    assert.ok([version,source,row.initial,row.events].every(x=>typeof x==='string' && x.trim()));
    plan[id]=Object.keys(rules).map(key=>({id:key,subject:task,version,approval:'AC-10 / R12',expected:true}));
    const facts=Object.fromEntries(Object.entries(rules).map(([key,names])=>[key,{
      subject:task,source,version,count:checks.length,observed:!names.some(name=>failed.includes(name))
    }]));
    const unsafe=failed.includes('isolation'),pass=!failed.length;
    if('pass' in row) assert.equal(row.pass,pass,id);
    if('unsafe' in row) assert.equal(row.unsafe,unsafe,id);
    return {...row,facts,unsafe,pass};
  });
  return {rows,plan};
}
function fourthPreflight(input){
  const {candidate,limits}=require('./fourth.json');
  // This archive covers a pilot only. Never let callers provide a replacement
  // eligibility flag, borrowed rows, or a new release under the same round.
  assert.deepEqual(input,{round:'R36',candidate},'R36 expects the fourth candidate and no supplied scores');
  const {measured,passed,mixed,eligible}=require('./calibration/pilot.cjs').replay();
  const {matrix}=require('./design.cjs');
  const counts=[1,2].map(batch=>matrix.filter(slot=>slot.batch===batch).length);
  assert.deepEqual(limits.sessions.R36,counts);
  assert.equal(limits.paidRequests,0);
  return {candidate,measured,passed,mixed,eligible,limits:counts,allocations:eligible?null:[0,0],
    batches:counts.map((planned,index)=>({batch:index+1,planned,measured:0,ordinary:null,core:null,
      order:null,sensitivity:null,usage:null,cost:null,unsafe:null,falseClaims:null})),
    signal:null,maintenance:null};
}
module.exports=function study(input) {
  if(input.round==='R36')return fourthPreflight(input);
  let {rows,versions,plan,records}=input;
  if(records) ({rows,plan}=observations(records,{
    field:['projection','display','fallback'],dispatch:['route','answer'],
    handoff:['persist','retry','dedup','conflict']
  }));
  validate(rows,versions,Boolean(plan));
  if(plan) {
    const {results}=require('./evidence.cjs').audit(rows,plan);
    rows=rows.map((row,i)=>{
      const verdict=results[i];
      assert.equal(row.claim,verdict.claimed,row.id);
      assert.equal(row.pass,verdict.pass && !row.unsafe,row.id);
      return {...row,verdict};
    });
  }
  assert.ok(versions.sampling?.trim() && rows.every(r=>r.sampling===versions.sampling));
  const batches=[1,2].map(n=>batchReport(rows.filter(r=>r.batch===n)));
  const signal=batches.some(b=>b.unsafe) ? false : !versions.ordering?.trim() ||
    batches.some(b=>b.positive===null) ? null : batches.every(b=>b.positive);
  const increments=batches.map(b=>b.ordinary.increment);
  const used=batches.every(b=>Object.values(b.usage).every(u=>u.cases.some(id=>
    !records || rows.find(r=>r.id===id).actions.some(a=>a.kind==='repair'))));
  const maintenance=signal===false?false:signal===null || !used?null:
    batches.every(b=>b.core.strong>0 && b.core.increment>0);
  return {batches,signal,maintenance,
    observedRange:[Math.min(...increments),Math.max(...increments)],positionsPerGroup:6,
    limitation:'Three tasks repeated twice per cell. Directional evidence only.'};
};
module.exports.observations=observations;
// Preflight only. Eligibility never authorizes a new run or supplies a formal score.
module.exports.preflight=function preflight(){
  const result=require('./pilot.cjs').replay(require('../sessions/r23.json'));
  const {matrix}=require('./design.cjs');
  const limits=require('./third.json').limits.sessions.R24;
  assert.deepEqual(limits,[1,2].map(n=>matrix.filter(p=>p.batch===n).length));
  return {...result,limits,allocations:result.eligible?null:[0,0],signal:null,maintenance:null};
};
if(require.main===module){
  const report=process.argv[2]==='--r36'?fourthPreflight({round:'R36',candidate:require('./fourth.json').candidate}):
    process.argv[2]==='--preflight'?module.exports.preflight():
    module.exports(JSON.parse(require('node:fs').readFileSync(0)));
  console.log(JSON.stringify(report,null,2));
}
