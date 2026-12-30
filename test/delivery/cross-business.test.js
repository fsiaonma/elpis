const assert=require('node:assert/strict');
const lab='../../sdd/part6-delivery/lab/';
it('R35 requires the issued sample and a same-version independent verdict for all positions',()=>{
  const replay=require(lab+'delivery-batch.cjs');
  const data=structuredClone(require(lab+'../sessions/r35.json'));
  const report=replay(data);
  assert.equal(report.cost.planned,26);
  assert.equal(report.cost.measured,26);
  assert.equal(report.cost.manualMinutes,null);
  for(const change of [
    rows=>{rows[0].notes=[];rows[0].credit='repair'},
    rows=>{rows[10].input=rows[6].output},
    rows=>{rows[0].review=rows[1].review},
    rows=>{rows[20].answer+=' approved'},
    rows=>{rows.pop()}
  ]){
    const altered=structuredClone(data);
    change(altered.rows);
    assert.throws(()=>replay(altered));
  }
});
