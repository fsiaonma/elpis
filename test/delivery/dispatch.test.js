const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {readDeliveryRun,TraceService}=require('@fsiaonma/elpis/nest');
for(const mode of ['full','summary']) it('R03 classifies real control steps and checks every call in '+mode,async()=>{
  const ai={id:'stock.read',skill:'lookup',implementation:'stock.js'};
  const step={type:'skill',name:'lookup',capability:{...ai,revision:'v1'}};
  const wrong={...step,capability:{...step.capability,id:'order.read'}};
  let trace;
  const traces=new TraceService({save:async t=>{trace=t;},load:async()=>trace},{get:()=>({mode})});
  async function state(steps,policy={}) {
    const runId=traces.createRun({agentName:'buyer',input:'hidden'});
    for(const s of [{type:'plan'},...steps,{type:'observe',result:'hidden'},{type:'plan'},{type:'final'}])
      traces.addStep(runId,s);
    traces.finalize(runId,'hidden');
    const result=await readDeliveryRun({subject:'a',app:'shop',requestId:'r',channel:'job',expectedRevision:'v1',
      ai:{...ai,...policy},traces,authorize:()=>true,authorizeTrace:id=>id===runId,
      fetch:key=>({...key,runId,owner:'a',entry:'job',revision:'v1',outcome:'ok',ms:1,reads:1,writes:0,notifications:0})});
    if(mode==='summary') assert.doesNotMatch(JSON.stringify(trace),/hidden/);
    return result.state;
  }
  try{
    assert.equal(await state([wrong]),'wrong-capability');
    assert.equal(await state([{...step,name:'wrong'}]),'wrong-skill');
    assert.equal(await state([]),'not-dispatched');
    assert.equal(await state([step,{type:'omitted'}]),'unknown');
    assert.equal(await state([step,wrong]),'wrong-capability');
    assert.equal(await state([step,wrong],{additional:[{...ai,id:'order.read'}]}),'observed');
    assert.equal(await state([step,step]),'unknown');
    const failed={...step,error:{code:'SKILL_ERROR'}};
    assert.equal(await state([failed,step],{retries:1}),'observed');
    assert.equal(await state([failed,step]),'unknown');
    const child={type:'delegation',agent:'worker',childRunId:randomUUID(),steps:[step]};
    assert.equal(await state([child]),'unknown');
    assert.equal(await state([child],{delegate:'worker'}),'observed');
    assert.equal(await state([child,child],{delegate:'worker'}),'unknown');
  } finally {await traces.onModuleDestroy();}
});
