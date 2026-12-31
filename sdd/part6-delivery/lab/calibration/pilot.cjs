// The pilot checks discrimination only. Never qualify a study by choosing the winning arm.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const cost=require('../cost.cjs');
const candidate=require('../fourth.json');
const hash=b=>createHash('sha256').update(b).digest('hex');
const slots={orders:['batch','csv'],docs:['ask','cite'],refund:['start','resume']};
const seals={
  'r32-plan':'f0b95b71f0b2bb22a744dc8dc1a20d353d3d51f91d7bd3d78b1360c760bb5a37',
  r32:'074c02bfdf4e2ae9fd778c717bd1878fd4a4619edfb9564a780c66dd6403a3f3',
  'r32-review':'54e2f95ffb8f263d4172c4e468cf3879c398dfc0365b150547efbe00f8e31e0a'
};
function archive(name){
  const data=readFileSync(__dirname+'/../../sessions/'+name+'.json');
  assert.equal(hash(data),seals[name],name);
  return JSON.parse(data);
}
function distribution(results){
  assert.equal(results.length,12);
  assert.ok(results.every(x=>x===null || typeof x==='boolean'));
  const measured=results.filter(x=>x!==null).length;
  const passed=Object.fromEntries(Object.keys(slots).map((key,i)=>
    [key,results.slice(4*i,4*i+4).filter(Boolean).length]));
  const mixed=Object.keys(passed).filter(k=>passed[k]>0 && passed[k]<4);
  return {measured,passed,mixed,eligible:measured===12 && mixed.length>=2};
}
function replay(batch=archive('r32'),review=archive('r32-review')){
  const plan=archive('r32-plan');
  assert.equal(plan.candidate,candidate.candidate);
  assert.deepEqual(batch,archive('r32'));
  assert.deepEqual(review,archive('r32-review'));
  for(const [file,digest] of Object.entries(plan.sources)){
    assert.equal(hash(readFileSync(__dirname+'/'+file)),digest);
  }
  for(const group of ['ordinary','legacy','core','full']){
    for(const [key,actions] of Object.entries(slots)){
      for(const mode of ['initial','partial','reference']){
        const actual=plan.controls[group][key+'/'+mode];
        assert.deepEqual(actual.map(x=>x.slice(0,2)),actions.map(k=>[k,mode==='reference']));
      }
    }
  }
  for(const data of [batch,review]){
    assert.equal(data.plan,seals['r32-plan']);
    assert.equal(data.candidate,plan.candidate);
    assert.equal(data.rows.length,candidate.limits.sessions.R32);
  }
  const previous=['r33','r35','r23'].flatMap(name=>require('../../sessions/'+name+'.json').rows);
  const items={},sessions=new Set(previous.map(r=>r.session));
  const inputs=new Set(previous.map(r=>r.input || r.initial));
  const pairs=new Map();
  const rows=batch.rows.map((r,i)=>{
    const v=review.rows[i],s=plan.slots[i],p=plan.protocol;
    assert.equal(s.topic,Object.keys(slots)[Math.floor(i/4)]);
    const arm=s.group+'/'+s.topic;
    assert.ok(!inputs.has(s.input));
    if(pairs.has(arm)){
      assert.equal(pairs.get(arm).input,s.input);
      assert.notEqual(pairs.get(arm).model,s.model);
    }else pairs.set(arm,s);
    for(const k of ['id','input','model'])assert.equal(s[k],r[k]);
    for(const k of ['id','session','source','events','log'])assert.ok(r[k] && r[k]===v[k]);
    assert.ok(!sessions.has(r.session));
    sessions.add(r.session);
    assert.equal(v.checks.length,2);
    const [first,again]=v.checks;
    assert.deepEqual(first,again);
    assert.deepEqual(first.held.map(x=>x.action),slots[s.topic]);
    const invalid=first.held.some(x=>typeof x.pass!=='boolean' ||
      !x.pass && (!x.site || !['ERR_ASSERTION','Error','CAPABILITY_FAILED'].includes(x.reason)));
    const evaluable=!invalid && r.exit===0 && r.statement.trim().length>0 && r.seconds<=p.seconds &&
      r.rounds<=p.rounds && r.tools<=p.calls && r.usage.input_tokens+r.usage.output_tokens<=p.tokens;
    const pass=evaluable && first.visible===0 && first.held.every(x=>x.pass);
    for(const x of first.held)items[x.action]=(items[x.action]||0)+Number(evaluable && x.pass);
    return {...r,group:s.group,pass,evaluable,first:pass,reviewSeconds:v.reviewSeconds,
      ineffective:r.feedback.filter(f=>f.exit!==0).length,
      omissions:evaluable?Number(!first.held[1].pass):null};
  });
  const costs=Object.fromEntries(['ordinary','full'].map(g=>[g,cost(rows.filter(r=>r.group===g),6)]));
  return {...distribution(rows.map(x=>x.evaluable?x.pass:null)),items,costs};
}
module.exports={distribution,replay};
if(require.main===module)console.log(JSON.stringify(replay(),null,2));
