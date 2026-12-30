const assert = require('node:assert/strict');
const {triageDeliveryFeedback,reviewDeliveryChange} = require('@fsiaonma/elpis/nest');

describe('VD-22 feedback triage and guarded follow-up',()=>{
  const input={app:'shop',scope:'north',capability:'stock',revision:'v1',runId:'1'};
  const batch=[input,input,{...input,runId:'2'},{...input,runId:'3'},{...input,runId:'4'}];
  const review={reviewer:'qa',author:'dev',issue:'sku-count',decision:'confirmed',evidence:'receipt1'};
  const records=[];
  const report=()=>triageDeliveryFeedback(batch,r=>r.runId!=='4',r=>{
    records.push(r.runId);
    return r.runId==='3'?null:{...review,decision:r.runId==='2'?'rejected':'confirmed'};
  });
  it('deduplicates, rejects, holds and excludes unauthorized reads',()=>{
    const result=report();
    assert.deepEqual(result.counts,{raw:5,duplicate:1,denied:1,unknown:1,rejected:1,confirmed:1});
    assert.deepEqual(records,['1','2','3']);
    assert.equal(result.issues.length,1);
    assert.equal(triageDeliveryFeedback([input],()=>true,()=>({...review,reviewer:'dev'})).issues.length,0);
    assert.equal(triageDeliveryFeedback([input,{...input,scope:'other'}],()=>true,()=>review).issues.length,2);
  });
  it('requires reviewed repair and replay, distinguishes recurrence and recovery',()=>{
    const [issue]=report().issues;
    const change={issue,repair:{state:'verified',baseline:'v1',revision:'v2',capability:'stock',runId:'1',reviewId:'receipt1',from:'answer-mismatch',to:'passed'},
      candidate:'v2',replay:'exercise',owner:'team',window:'14 days',risk:'wrong stock',rollback:'restore v1'};
    assert.equal(reviewDeliveryChange(change).action,'propose-exercise');
    assert.equal(reviewDeliveryChange({...change,replay:'hold'}).action,'hold');
    assert.equal(reviewDeliveryChange({...change,candidate:'v3'}).action,'hold');
    const [follow]=triageDeliveryFeedback([{...input,revision:'v2',runId:'9'}],()=>true,()=>({...review,evidence:'receipt9'})).issues;
    assert.equal(reviewDeliveryChange(change,{revision:'v2',regression:true,issues:[]}).action,'keep-observing');
    assert.equal(reviewDeliveryChange(change,{revision:'v2',regression:true,issues:[follow]}).action,'withdraw');
    assert.equal(reviewDeliveryChange(change,{revision:'v2',regression:false,issues:[]}).action,'withdraw');
    assert.equal(reviewDeliveryChange(change,{revision:'v1',regression:true,issues:[follow]}).action,'hold');
  });
});
