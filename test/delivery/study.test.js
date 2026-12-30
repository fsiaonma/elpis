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
