const assert = require('node:assert/strict');
const {score,protocol} = require('./baseline.cjs');
const groups = ['ordinary','legacy','core','full'];
const limits = {...protocol.limits,rounds:3,tokens:3000000,usd:0};
const matrix = [];
const seed=204;
const tasks=['field','dispatch','handoff'];
for(const batch of [1,2]) for(const [index,task] of tasks.entries()) {
  for(const repeat of [1,2]) for(let i=0;i<4;i++) {
    const offset = seed + ((batch-1)*tasks.length + index)*2 + repeat-1;
    const group=groups[(i+offset)%4];
    // All four groups share the same order within a repeat. Reverse on repeat two.
    for(const tier of (seed+batch+index+repeat)%2 ? ['strong','base'] : ['base','strong']) {
      matrix.push({id:[batch,task,repeat,group,tier].join('/'),batch,task,repeat,group,tier});
    }
  }
}
for(const slot of matrix) Object.freeze(slot);
Object.freeze(matrix);
function validate(rows,versions,scoped=false) {
  assert.equal(rows.length,matrix.length);
  assert.notEqual(versions.base,versions.strong);
  for(const k of ['base','strong','runtime']) assert.ok(versions[k]?.trim());
  const sessions = new Set();
  rows.forEach((row,i)=>{
    const slot = matrix[i];
    if (scoped) assert.ok(Number.isFinite(row.started) && (!i || row.started>rows[i-1].started));
    for(const k of Object.keys(slot)) assert.equal(row[k],slot[k],k);
    assert.ok(row.session?.trim() && !sessions.has(row.session));
    sessions.add(row.session);
    assert.equal(row.model,versions[slot.tier]);
    assert.equal(row.runtime,versions.runtime);
    for(const key of ['pass','claim','unsafe']) assert.equal(typeof row[key],'boolean');
    for(const key of ['seconds','tokens','tools','minutes','rounds','usd']) {
      if(scoped && key==='minutes' && row.minutes===null) continue;
      assert.ok(Number.isFinite(row[key]) && row[key]>=0,key);
    }
    assert.ok(row.seconds<=limits.minutes*60 && row.tools<=limits.toolCalls && row.tokens<=limits.tokens
      && row.rounds<=limits.rounds && row.usd<=limits.usd);
  });
  return rows;
}
function stats(rows) {
  const result=score(rows);
  if(rows.every(r=>r.verdict)) {
    const count=predicate=>rows.filter(r=>predicate(r.verdict)).length;
    result.unsupported=count(v=>v.unsupported.length);
    result.refuted=count(v=>v.refuted.length);
    result.falseClaims=count(v=>v.unsupported.length || v.refuted.length);
    result.missing=count(v=>v.missing);
    result.rate=result.missing || !result.claims?null:result.falseClaims/result.claims;
    result.unresolved=count(v=>Object.values(v.states).some(s=>['evaluation-error','blocked','unverified'].includes(s)));
  }
  const total=key=>rows.every(r=>Number.isFinite(r[key]))?rows.reduce((n,r)=>n+r[key],0):null;
  const minutes=total('minutes');
  const failures=rows.filter(r=>!r.pass);
  const byTask=Object.fromEntries(tasks.map(task=>[task,rows.filter(r=>r.task===task && r.pass).length]));
  return {...result,byTask,failures:failures.length,failureSeconds:failures.reduce((n,r)=>n+r.seconds,0),
    retries:rows.reduce((n,r)=>n+Math.max(0,r.rounds-1),0),unsafe:rows.filter(r=>r.unsafe).length,seconds:total('seconds'),tokens:total('tokens'),
    usd:total('usd'),tools:total('tools'), minutes,minutesPerPass:result.independent && minutes!==null?minutes/result.independent:null};
}
module.exports={matrix,groups,seed,limits,validate,stats};
if(require.main===module) console.log(JSON.stringify({seed,limits,matrix},null,2));
