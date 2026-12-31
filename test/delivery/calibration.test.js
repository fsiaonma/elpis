const assert=require('node:assert/strict');
it('R32 calibrates both paths of three tasks including the old consumers',async()=>{
  const dir='../../sdd/part6-delivery/lab/calibration/';
  const {judge}=require(dir+'judge.cjs');
  const {topics}=require(dir+'cases.cjs');
  assert.equal(Object.keys(topics).length,3);
  for(const [key,topic] of Object.entries(topics)){
    for(const mode of ['initial','partial','reference']){
      const result=await judge(key,topic[mode],'held');
      assert.deepEqual(result.map(r=>r.pass),[mode==='reference',mode==='reference']);
    }
  }
});

it('R32 requires twelve evaluable positions and two mixed topics without comparing winners',()=>{
  const {distribution}=require('../../sdd/part6-delivery/lab/calibration/pilot.cjs');
  const sample=counts=>counts.flatMap(n=>[0,1,2,3].map(i=>i<n));
  assert.equal(distribution(sample([0,1,3])).eligible,true);
  for(const counts of [[4,4,4],[0,0,0],[1,4,0]])assert.equal(distribution(sample(counts)).eligible,false);
  const partial=sample([2,2,2]);
  partial[0]=null;
  assert.equal(distribution(partial).eligible,false);
  assert.throws(()=>distribution(partial.slice(1)));
});

it('R32 binds every grading to the candidate, frozen slot, delivery and independent checks',()=>{
  const {replay}=require('../../sdd/part6-delivery/lab/calibration/pilot.cjs');
  const rows=require('../../sdd/part6-delivery/sessions/r32.json');
  const review=require('../../sdd/part6-delivery/sessions/r32-review.json');
  assert.equal(replay(rows,review).measured,12);
  for(const change of [
    (r,v)=>{v.rows[0].checks[0].held[0].pass=!v.rows[0].checks[0].held[0].pass},
    (r,v)=>{r.rows[0].source=v.rows[0].source='a'.repeat(64)},
    r=>{r.rows[0].session=r.rows[1].session},
    r=>{r.candidate='previous'},
    r=>{r.rows[0].seconds=0},
    r=>{r.rows.reverse()}
  ]){
    const r=structuredClone(rows),v=structuredClone(review);
    change(r,v);
    assert.throws(()=>replay(r,v));
  }
});
