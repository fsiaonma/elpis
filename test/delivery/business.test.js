const assert=require('node:assert/strict');
const root='../../sdd/part6-delivery/';
const rows=require(root+'sessions/r26.json');
const cases=require(root+'lab/business/cases.cjs');
describe('R26 calibrated non-recruitment applications',()=>{
  it('retains red and green controls for all four isolated installations',()=>{
    assert.deepEqual(rows.map(r=>r.topic),Object.keys(cases));
    for(const r of rows){
      assert.equal(r.integrity,require(root+'lab/third.json').candidate);
      assert.match(r.failure,/actual - expected/);
    }
    const [web,job,kb,metrics]=rows.map(r=>r.result);
    assert.deepEqual(web.denied.effects,[]);
    assert.deepEqual(job.retry.ledger,job.denied.ledger);
    assert.equal(job.retry.ledger.refund.length,1);
    assert.equal(kb.current.model.tags.length,9);
    assert.equal(kb.denied.model,null);
    assert.deepEqual(metrics.denied.effects,[]);
    assert.equal(metrics.current.answer.amount,7);
  });
});
