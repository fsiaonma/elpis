const assert=require('node:assert/strict');
const valid=n=>Number.isFinite(n) && n>=0;
function cost(rows,planned){
  assert.ok(Number.isSafeInteger(planned) && planned>0 && planned>=rows.length);
  assert.equal(new Set(rows.map(r=>r.session)).size,rows.length);
  for(const r of rows){
    assert.ok(r.session && typeof r.pass==='boolean');
    if(r.usage){
      const {input_tokens:i,cached_input_tokens:c,output_tokens:o}=r.usage;
      assert.ok([i,o].every(valid) && (c==null || valid(c) && c<=i));
    }
  }
  const sum=fn=>{
    if(rows.length!==planned)return null;
    const values=rows.map(fn);
    return values.every(valid)?Number(values.reduce((a,b)=>a+b,0).toFixed(3)):null;
  };
  const passed=rows.filter(r=>r.pass).length;
  const manualMinutes=sum(r=>r.manualMinutes);
  const input=sum(r=>r.usage?.input_tokens),cached=sum(r=>r.usage?.cached_input_tokens);
  const output=sum(r=>r.usage?.output_tokens);
  return {planned,measured:rows.length,passed,first:sum(r=>typeof r.first==='boolean'?Number(r.first):null),
    preparation:sum(r=>r.preparation),seconds:sum(r=>r.seconds),failureSeconds:sum(r=>r.pass?0:r.seconds),
    review:sum(r=>r.reviewSeconds),maintenance:sum(r=>r.maintenanceSeconds),manualMinutes,
    minutesPerPass:passed && manualMinutes!==null?manualMinutes/passed:null,
    tools:sum(r=>r.tools),retries:sum(r=>r.rounds-1),ineffective:sum(r=>r.ineffective),
    omissions:sum(r=>r.omissions),input,cached,nonCached:input===null || cached===null?null:input-cached,
    output,tokens:input===null || output===null?null:input+output,charge:sum(r=>r.charge)};
}
module.exports=cost;
