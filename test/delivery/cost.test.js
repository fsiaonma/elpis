const assert=require('node:assert/strict');
it('R34 includes failures and accounts for cached inputs only once',()=>{
  const report=require('../../sdd/part6-delivery/lab/cost.cjs');
  const row={session:'one',pass:true,first:true,tools:2,seconds:10,manualMinutes:2,
    usage:{input_tokens:11,cached_input_tokens:8,output_tokens:3},rounds:1,omissions:0};
  const other={...row,pass:false,first:false,session:'two',rounds:2};
  const result=report([row,other],2);
  assert.equal(result.tokens,28);
  assert.equal(result.nonCached,6);
  assert.equal(result.seconds,20);
  assert.equal(result.retries,1);
  assert.equal(result.failureSeconds,10);
  assert.equal(result.minutesPerPass,4);
  assert.equal(report([other],1).minutesPerPass,null);
  assert.equal(report([row],2).manualMinutes,null);
  assert.equal(report([{...row,manualMinutes:null}],1).minutesPerPass,null);
  assert.throws(()=>report([row,row],2));
  assert.throws(()=>report([{...row,usage:{...row.usage,cached_input_tokens:16}}],1));
});
