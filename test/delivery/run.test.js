const assert = require('node:assert/strict');
const { readDeliveryRun, TraceService } = require('@fsiaonma/elpis/nest');

describe('VD-04 runtime evidence', () => {
  for (const channel of ['http','job']) it(channel + ' authorizes before read and binds saved execution', async () => {
    let saved, reads = 0;
    const traces = new TraceService({save:async t => { saved=t; },load:async () => saved});
    const runId = traces.createRun({agentName:'clerk', input:'secret'});
    const stamp = {id:'stock.read', revision:'v1', implementation:'stock.js#read'};
    traces.addStep(runId,{type:'skill',name:'lookup',capability:stamp,result:{sku:'A1'}});
    traces.finalize(runId,'secret');
    const row = {owner:'a',app:'store',channel,requestId:'r1',revision:'v1',entry:'lookup',ms:12,
      outcome:'ok',reads:1,writes:0,notifications:0,runId};
    const options = {app:'store',channel,requestId:'r1',expectedRevision:'v1',subject:'a',ai:{...stamp,skill:'lookup'},
      authorize:() => true, fetch:async () => { reads++; return row; },traces};
    const inspect = patch => readDeliveryRun({...options,...patch});
    assert.deepEqual(await inspect({authorize:()=>false}),{state:'denied'});
    assert.equal(reads,0);
    assert.deepEqual(await inspect({subject:'b'}),{state:'denied'});
    assert.equal((await inspect({expectedRevision:'v2'})).state,'version');
    assert.equal((await inspect({fetch:()=>({...row,ms:null})})).state,'unknown');
    const broken={flush:async()=>({persistence:'saved'}),load:async()=>saved};
    assert.equal((await inspect({traces:broken})).state,'unknown');
    const normal = await inspect();
    assert.equal(normal.state,'observed');
    assert.equal(normal.runId,runId);
    assert.doesNotMatch(JSON.stringify(normal),/secret|owner/);
    saved.steps=[];
    assert.equal((await inspect()).state,'not-dispatched');
    saved=null;
    assert.equal((await inspect()).state,'unknown');
    delete row.runId;
    row.outcome='forbidden';
    assert.equal((await inspect({ai:undefined,traces:undefined})).outcome,'forbidden');
    await traces.onModuleDestroy();
  });
});
