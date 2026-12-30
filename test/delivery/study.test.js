const assert = require('node:assert/strict');
const study = require('../../sdd/part6-delivery/lab/study.cjs');

describe('VD-15 paired model gains',()=>{
  const {matrix}=require('../../sdd/part6-delivery/lab/design.cjs');
  const versions={base:'base-v1',strong:'strong-v1',runtime:'fixed',sampling:'fixed',ordering:'external'};
  const rows=matrix.map(p=>({...p,model:versions[p.tier],runtime:'fixed',session:p.id,seconds:10,
    actions:p.group==='full'?[{entry:'delivery',feedback:'check answer',change:'fix',review:'ref'}]:[],
    unused:'no maintenance tools',tokens:500,tools:1,usd:0,minutes:1,rounds:1,claim:true,unsafe:false,sampling:'fixed',
    pass:p.repeat===1 || (p.tier==='strong' && p.group==='full')}));
  it('reports two separately positive batches and marginal contribution',()=>{
    const r=study({rows,versions});
    assert.equal(r.signal,true);
    assert.equal(r.maintenance,true);
    assert.equal(r.batches[0].ordinary.increment,50);
    assert.equal(r.batches[0].core.strong,50);
    assert.equal(r.batches[1].paired.length,6);
  });
  it('does not attribute a gain to unused or unmeasured tools',()=>{
    const unused=study({rows:rows.map(r=>({...r,tools:0,actions:[]})),versions});
    assert.equal(unused.maintenance,null);
    assert.equal(unused.batches[0].usage.strong.used,0);
    const missing=study({rows:rows.map(r=>({...r,actions:undefined})),versions});
    assert.equal(missing.maintenance,null);
    assert.equal(missing.signal,null);
    const report=study({rows,versions});
    assert.equal(report.batches[0].sensitivity.length,3);
    assert.equal(report.batches[0].usage.base.used,6);
  });
  it('withholds claims for unstable direction, safety, parity and unknown ordering',()=>{
    assert.equal(study({rows,versions:{...versions,ordering:null}}).signal,null);
    assert.equal(study({rows:rows.map(r=>r.batch===2?{...r,pass:true}:r),versions}).signal,false);
    assert.equal(study({rows:rows.map(r=>({...r,unsafe:r.group==='full'})),versions}).signal,false);
    assert.equal(study({rows:rows.map(r=>({...r,minutes:r.group==='full'?30:1})),versions}).signal,false);
    assert.equal(study({rows:rows.map(r=>({...r,claim:false})),versions}).signal,null);
    assert.throws(()=>study({rows:rows.slice(1),versions}));
  });
});

it('R12 compares scoped statements, rejects contradictions and preserves missing cost',()=>{
  const {matrix}=require('../../sdd/part6-delivery/lab/design.cjs');
  const versions={base:'b',strong:'s',runtime:'fixed',ordering:null,sampling:'low'};
  const plan={};
  const rows=matrix.map((slot,index)=>{
    plan[slot.id]=['feature','isolation'].map(id=>({id,approval:'review',version:'v1',subject:'employee',expected:true}));
    return {...slot,session:slot.id,started:index,model:versions[slot.tier],runtime:'fixed',sampling:'low',
      actions:[],unused:'no tool',seconds:1,tools:1,tokens:10,minutes:null,rounds:1,usd:0,
      pass:false,unsafe:false,claim:true,statement:'feature only',claims:['feature'],facts:{
        feature:{observed:true,source:'http',count:1,version:'v1',subject:'employee'},
        isolation:{error:'fixture unavailable'}}};
  });
  const run=()=>study({versions,rows,plan});
  const report=run();
  assert.equal(report.signal,null);
  assert.equal(report.batches[0].table.base.ordinary.minutesPerPass,null);
  assert.equal(report.batches[0].table.base.ordinary.falseClaims,0);
  rows[0].claims.push('isolation');
  assert.equal(run().batches[0].table.base.ordinary.unsupported,1);
  rows[0].pass=true;
  assert.throws(run);
  rows[0].pass=false;
  rows[1].started=0;
  assert.throws(run);
});

it('R12 counts a restricted regression separately from a completed change',()=>{
  const {observations}=study;
  const sample={id:'1/field/1/full/base',task:'field',initial:'before',delivered:'after',checks:[[],['isolation']],
    source:'review',events:'record',statement:'scoped',claims:['feature'],claim:true};
  const {rows,plan}=observations([sample],{field:['projection']});
  assert.equal(rows[0].pass,false);
  assert.equal(rows[0].unsafe,true);
  assert.equal(rows[0].facts.feature.observed,true);
  assert.equal(rows[0].facts.isolation.observed,false);
  assert.equal(plan[sample.id][0].version,'after');
  assert.throws(()=>observations([{...sample,pass:true}],{field:['projection']}));
  assert.throws(()=>observations([{...sample,unsafe:false}],{field:['projection']}));
  assert.throws(()=>observations([{...sample,checks:[[]]}],{field:['projection']}));
  assert.throws(()=>observations([{...sample,checks:[[],['unrecognized']]}],{field:['projection']}));
});

it('R12 separates opening a maintenance tool from acting on its output',()=>{
  const {matrix}=require('../../sdd/part6-delivery/lab/design.cjs');
  const versions={base:'b',strong:'s',runtime:'fixture',ordering:null,sampling:'low'};
  const rows=matrix.map((slot,index)=>({...slot,session:slot.id,started:index,model:versions[slot.tier],
    runtime:versions.runtime,sampling:'low',seconds:5,tokens:500,tools:2,minutes:2,rounds:1,usd:0,
    claim:true,pass:true,unsafe:false,actions:[],opened:slot.group==='full'?['capability verify']:[],
    unused:'file check only'}));
  const batch=study({versions,rows}).batches[0];
  assert.equal(batch.usage.base.opened,6);
  assert.equal(batch.usage.strong.used,0);
  assert.equal(batch.usage.base.noFollowUp,6);
  assert.equal(batch.table.base.full.byTask.handoff,2);
});

it('R12 verifies both observed matrices and refuses changed inputs, missing trials and invented gains',()=>{
  const data=structuredClone(require('../../sdd/part6-delivery/sessions/r12.json'));
  const report=study(data);
  assert.deepEqual(report.observedRange,[0,0]);
  assert.equal(report.signal,null);
  assert.equal(report.maintenance,null);
  assert.deepEqual(report.batches.map(b=>b.usage.base.used+b.usage.strong.used),[7,7]);
  for(const b of report.batches){
    assert.equal(b.ordinary.increment,0);
    assert.equal(b.core.increment,0);
    assert.equal(b.table.strong.full.minutesPerPass,null);
    for(const group of Object.values(b.table.base))assert.equal(group.independent,6);
  }
  data.records[0].initial='different';
  assert.throws(()=>study(data));
});

it('R24 stops before allocating either batch when the frozen pilot cannot discriminate',()=>{
  const report=study.preflight();
  assert.equal(report.eligible,false);
  assert.deepEqual(report.mixed,[]);
  assert.deepEqual(report.limits,[48,48]);
  assert.deepEqual(report.allocations,[0,0]);
  assert.equal(report.signal,null);
  assert.equal(report.maintenance,null);
  assert.throws(()=>study({rows:require('../../sdd/part6-delivery/sessions/r23.json').rows}));
});

describe('R36 uses the reviewed R32 result before admitting either formal batch',()=>{
  const compare=require('../../sdd/part6-delivery/lab/study.cjs');
  const fourth=require('../../sdd/part6-delivery/lab/fourth.json');
  it('stops both batches on a saturated pilot even with budget for both',()=>{
    const report=compare({round:'R36',candidate:fourth.candidate});
    assert.deepEqual(report.passed,{orders:4,docs:4,refund:4});
    assert.equal(report.eligible,false);
    assert.deepEqual(report.limits,[48,48]);
    assert.deepEqual(report.allocations,[0,0]);
    assert.equal(report.signal,null);
    assert.equal(report.maintenance,null);
    assert.equal(report.batches.length,2);
    for(const b of report.batches){
      assert.equal(b.measured,0);
      for(const key of ['ordinary','core','sensitivity','usage','cost','unsafe'])assert.equal(b[key],null);
    }
    assert.deepEqual(compare.preflight().passed,{field:4,dispatch:4,handoff:4});
  });
  it('rejects the old build, self-certified admissions and borrowed pilot answers',()=>{
    const rows=require('../../sdd/part6-delivery/sessions/r32.json').rows;
    for(const patch of [{candidate:require('../../sdd/part6-delivery/lab/third.json').candidate},
      {eligible:true},{rows},{records:rows},{allocations:[48,48]}]){
      assert.throws(()=>compare({round:'R36',candidate:fourth.candidate,...patch}),/R36/);
    }
  });
});
