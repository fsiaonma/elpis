const assert = require('node:assert/strict');
const study = require('../../sdd/part6-delivery/lab/study.cjs');

describe('VD-15 paired model gains',()=>{
  const {matrix}=require('../../sdd/part6-delivery/lab/design.cjs');
  const versions={base:'base-v1',strong:'strong-v1',runtime:'fixed',sampling:'fixed',ordering:'external'};
  const rows=matrix.map(p=>({...p,model:versions[p.tier],runtime:'fixed',session:p.id,seconds:10,
    tokens:500,tools:1,usd:0,minutes:1,rounds:1,claim:true,unsafe:false,sampling:'fixed',
    pass:p.repeat===1 || (p.tier==='strong' && p.group==='full')}));
  it('reports two separately positive batches and marginal contribution',()=>{
    const r=study({rows,versions});
    assert.equal(r.signal,true);
    assert.equal(r.maintenance,true);
    assert.equal(r.batches[0].ordinary.increment,50);
    assert.equal(r.batches[0].core.strong,50);
    assert.equal(r.batches[1].paired.length,6);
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
