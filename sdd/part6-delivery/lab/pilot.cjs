// Pilot eligibility is pooled by topic. It does not measure a treatment effect.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {groups,limits}=require('./design.cjs');
const plan=require('../sessions/r23-plan.json');
const controls=require('../sessions/r23-controls.json');
const topics={field:['recommend','export'],dispatch:['batch','ask'],handoff:['reserve','status']};
const hash=b=>createHash('sha256').update(b).digest('hex');
const label=s=>typeof s==='string' && s.trim().length>0;
function calibrate(){
  assert.equal(plan.candidate,require('./third.json').candidate);
  assert.equal(hash(readFileSync(require.resolve('../sessions/r23-controls.json'))),plan.files['controls23.json']);
  const fixtures=require('../sessions/r23-fixtures.json');
  for(const [file,expected] of Object.entries(plan.files)){
    if(file.startsWith('pilot/')) assert.equal(hash(fixtures[file]),expected);
  }
  for(const group of groups) for(const [task,names] of Object.entries(topics)){
    const control=controls[group+'/'+task];
    assert.deepEqual(control.before.map(r=>r.slice(0,2)),names.map(k=>[k,'fail']));
    assert.deepEqual(control.after,names.map(k=>[k,'pass']));
    if(group==='full') assert.equal(control.plan,'matched → stale');
  }
  assert.notEqual(plan.models.base,plan.models.strong);
  assert.equal(plan.matrix.length,12);
  for(const task of Object.keys(topics)) for(const group of ['ordinary','full']){
    for(const tier of ['base','strong']){
      assert.equal(plan.matrix.filter(x=>x.task===task && x.group===group && x.tier===tier).length,1);
    }
  }
}
function pilot(rows){
  calibrate();
  assert.equal(rows.length,plan.matrix.length);
  const sessions=new Set(),starts=new Map(),ineligible=[];
  const passed={field:0,dispatch:0,handoff:0};
  const items=Object.fromEntries(Object.values(topics).flat().map(k=>[k,0]));
  for(const [i,r] of rows.entries()){
    assert.deepEqual(r.slot,plan.matrix[i]);
    const {group,task,tier}=r.slot;
    assert.equal(r.model,plan.models[tier]);
    assert.ok([r.session,r.initial,r.source,r.log,r.events,r.statement].every(label));
    assert.ok(!sessions.has(r.session));
    sessions.add(r.session);
    const key=group+'/'+task;
    if(starts.has(key)) assert.equal(r.initial,starts.get(key));
    starts.set(key,r.initial);
    assert.deepEqual(r.checks.map(c=>c[0]),topics[task]);
    for(const [id,result,reason,location] of r.checks){
      assert.ok(result==='pass' || result==='fail');
      // The reservation control deliberately throws on first notification.
      if(result==='fail') assert.ok(label(location) && (reason==='ERR_ASSERTION' ||
        id==='reserve' && ['Error','CAPABILITY_FAILED'].includes(reason)));
    }
    const over=([key,max])=>!Number.isFinite(r[key]) || r[key]<0 || r[key]>max;
    if(r.exit!==0 || r.review!=='business' ||
      Object.entries({seconds:limits.minutes*60,tokens:limits.tokens,tools:limits.toolCalls,rounds:limits.rounds}).some(over)){
      ineligible.push(i+1);
      continue;
    }
    for(const [id,result] of r.checks) if(result==='pass') items[id]++;
    if(r.checks.every(c=>c[1]==='pass')) passed[task]++;
  }
  const mixed=Object.keys(passed).filter(t=>passed[t]>0 && passed[t]<4);
  return {passed,items,mixed,ineligible,eligible:ineligible.length===0 && mixed.length>=2};
}
module.exports=pilot;
module.exports.calibrate=calibrate;
const {verified}=require('./receipts.cjs');
module.exports.verified=verified;
function replay(batch){
  assert.equal(batch.candidate,plan.candidate);
  assert.equal(batch.seal,hash(readFileSync(require.resolve('../sessions/r23-plan.json'))));
  for(const [i,row] of batch.rows.entries()){
    assert.ok(verified(row,i),'missing or conflicting independent receipt '+(i+1));
    assert.equal(row.verifiedTwice,true);
    assert.equal(row.tokens,row.usage.input_tokens+row.usage.output_tokens);
    assert.equal(row.originalTestsRetained,true);
  }
  return pilot(batch.rows);
}
module.exports.replay=replay;
if(require.main===module) console.log(JSON.stringify(replay(require('../sessions/r23.json')),null,2));
