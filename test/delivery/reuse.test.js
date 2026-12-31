const assert = require('node:assert/strict');
const reuse = require('../../sdd/part6-delivery/lab/reuse.cjs');

it('VD-10 does not turn early intent or assisted work into adoption',()=>{
  const row={integrity:require('../../sdd/part5-ai-engineering/release/v3-23-npm-results.json').publish.integrity,id:1, state:'trial', independent:true, consent:true, evidence:'local', started:'2026-01-01T00:00:00Z',
    interruption:'none',retries:0,help:false,summary:true,example:true,app:true,adopted:true,
    seconds:{first:2,install:4,network:0,result:7,app:90,adoption:100},follow:{
      at:'2026-01-15T00:00:00Z',choice:'continued',reason:'test',task:'new',alternative:'other',
      reviewedEvidence:'receipt',freeChoice:true,newTask:true,consent:true}};
  const check=patch=>reuse({rows:[{...row,...patch}],version:'3.0.0',asOf:'2026-02-01T00:00:00Z'});
  assert.equal(check({}).verified,1);
  assert.equal(check({}).target,null);
  for(const patch of [{newTask:false},{freeChoice:false},{consent:false},{at:'2026-01-14T23:59:59Z'},{alternative:''}])
    assert.equal(check({follow:{...row.follow,...patch}}).verified,0);
  assert.equal(check({help:true}).verified,0);
  assert.equal(check({integrity:undefined}).verified,0);
  assert.equal(check({integrity:undefined}).followups[0].outcome,'unknown');
});
