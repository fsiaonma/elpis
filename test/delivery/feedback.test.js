const assert = require('node:assert/strict');
const {replayDeliveryModels,triageDeliveryFeedback,reviewDeliveryChange} = require('@fsiaonma/elpis/nest');

describe('VD-22 feedback triage and guarded follow-up',()=>{
  const input={app:'shop',scope:'north',capability:'stock',revision:'v1',runId:'1',candidateId:'a'};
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
  it('OP-10 refuses self-review even when the author or reviewer ID has edge whitespace',()=>{
    for(const fields of [{author:' qa'}, {reviewer:'dev\t'}, {reviewer:' dev ',author:'dev\n'}]){
      const result=triageDeliveryFeedback([input],()=>true,()=>({...review,...fields}));
      assert.equal(result.counts.unknown,1);
      assert.equal(result.issues.length,0);
    }
  });
  it('retains two distinct candidates from one run and merges reviewed repeats only',()=>{
    const r=triageDeliveryFeedback([input,{...input,candidateId:'b'},input],()=>true,
      ref=>({...review,issue:ref.candidateId}));
    assert.equal(r.issues.length,2);
    assert.equal(r.counts.duplicate,1);
    assert.deepEqual(r.issues.map(i=>i.candidates[0]),['a','b']);
  });
  it('requires reviewed repair and replay, distinguishes recurrence and recovery',async()=>{
    const [issue]=report().issues;
    const change={issue,repair:{state:'verified',baseline:'v1',revision:'v2',capability:'stock',runId:'1',reviewId:'receipt1',from:'answer-mismatch',to:'passed'},
      candidate:'v2',replay:'exercise',owner:'team',window:'14 days',risk:'wrong stock',rollback:'restore v1'};
    assert.equal(reviewDeliveryChange(change).action,'hold');
    const facts={calls:[],objects:[],fields:[],answer:7,state:'ok',writes:0,notifications:0};
    const cases=['answer','access','refusal','retry'].flatMap(category=>[1,2,3].map(n=>({
      id:category+n,category,snapshot:category+n,review:'qa',critical:true,revision:'v1',expected:facts})));
    const replay=async(mode,patch={})=>replayDeliveryModels({cases,mode,before:'same',after:'same',
      axis:{kind:'code',from:'v1',to:'v2'},maxMs:3000,maxCost:0,authorize:()=>true,prepare:()=>true,
      change:{...input,issue:issue.issue,reviewId:'receipt1',...patch},
      execute:async r=>({...r,facts,cost:0,ms:1,external:0})});
    change.replay=await replay('fixture');
    assert.equal(reviewDeliveryChange(change).action,'propose-exercise');
    assert.equal(reviewDeliveryChange({...change,replay:{...change.replay,decision:'recommend'}}).action,'hold');
    assert.equal(reviewDeliveryChange({...change,replay:await replay('reviewed',{app:'other'})}).action,'hold');
    assert.equal(reviewDeliveryChange({...change,replay:await replay('reviewed')}).action,'propose');
    assert.equal(reviewDeliveryChange({...change,replay:'hold'}).action,'hold');
    assert.equal(reviewDeliveryChange({...change,candidate:'v3'}).action,'hold');
    const [follow]=triageDeliveryFeedback([{...input,revision:'v2',runId:'9'}],()=>true,()=>({...review,evidence:'receipt9'})).issues;
    assert.equal(reviewDeliveryChange(change,{revision:'v2',regression:true,issues:[]}).action,'keep-observing');
    assert.equal(reviewDeliveryChange(change,{revision:'v2',regression:true,issues:[follow]}).action,'withdraw');
    assert.equal(reviewDeliveryChange(change,{revision:'v2',regression:false,issues:[]}).action,'withdraw');
    assert.equal(reviewDeliveryChange(change,{revision:'v1',regression:true,issues:[follow]}).action,'hold');
  });
});
