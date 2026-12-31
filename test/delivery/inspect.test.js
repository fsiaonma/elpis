const assert = require('node:assert/strict');
const {createDeliveryInspector} = require('@fsiaonma/elpis/nest');

describe('VD-18 read-only incident tool', () => {
  const row={requestId:'r',app:'shop',channel:'http',entry:'GET /stock',revision:'v1',owner:'member',
    ms:3,outcome:'ok',reads:1,writes:0,notifications:0};
  const base={...row,expectedRevision:'v1',subject:'member',authorize:()=>true,fetch:()=>row};
  const ai={id:'stock.read',implementation:'stock.js#read',skill:'lookup'};
  const aiSource={...base,ai,access:{scope:'shop:member',authorize:()=>true},
    authorizeTrace:id=>id==='one',fetch:()=>({...row,runId:'one'}),traces:{
    flush:()=>({persistence:'saved',execution:'completed'}),
    load:()=>({runId:'one',agentName:'shop',steps:[{type:'skill',name:'lookup',result:7,capability:{...ai,revision:'v1'}}]})
  }};
  const inspect = (source,entry=row.entry,answer)=>createDeliveryInspector(()=>({source,entry,answer}))('r');
  it('locates four failures without exposing input or running a repair',async()=>{
    assert.equal((await inspect(base,'POST /stock')).finding,'route');
    assert.equal((await inspect({...base,channel:'job',fetch:()=>({...row,channel:'job',outcome:'failed'})})).finding,'job');
    assert.equal((await inspect({...aiSource,ai:{...ai,skill:'other'}})).finding,'dispatch');
    const result=await inspect(aiSource,row.entry,run=>run==='one' ? {actual:39,expected:7}:null);
    assert.equal(result.finding,'answer');
    assert.doesNotMatch(JSON.stringify(result),/member|39/);
    assert.equal((await inspect(base)).finding,'no-fault-observed');
  });
  it('stops on offline, denial, version drift and missing evidence',async()=>{
    for(const patch of [{fetch:()=>{throw Error('private');}},{authorize:()=>false},{expectedRevision:'v2'},{fetch:()=>null}]) {
      const report=await inspect({...base,...patch});
      assert.equal(report.finding,'blocked');
      assert.doesNotMatch(JSON.stringify(report),/stock|member|private/);
    }
  });
});

it('VD-18 inspect a live HTTP request with the application AI runtime disabled', async () => {
  const app = require('express')();
  const log=new Map();
  app.get('/stock', (req,res)=>{
    log.set('http-1',{app:'shop',channel:'http',requestId:'http-1',owner:'local',entry:'GET /stock',
      revision:'v1',ms:0,reads:1,writes:0,notifications:0,outcome:'ok'});
    res.set('X-Request-Id','http-1').json({available:7});
  });
  const response=await require('supertest')(app).get('/stock').expect(200);
  const inspect=createDeliveryInspector(requestId=>({entry:'GET /items',source:{
    app:'shop',channel:'http',requestId,expectedRevision:'v1',subject:'local',
    authorize:(_,subject)=>subject==='local',fetch:key=>log.get(key.requestId)
  }}));
  const result=await inspect(response.headers['x-request-id']);
  assert.equal(result.finding,'route');
  assert.equal(result.run.entry,'GET /stock');
});

it('VD-18 binds a server-side source once and distinguishes dispatch from missing evidence',async()=>{
  const ai={id:'one',implementation:'one.js',skill:'check'};
  const base={app:'one',channel:'http',subject:'a',expectedRevision:'r1',ai,access:{scope:'a',authorize:()=>true},
    authorize:()=>true,authorizeTrace:id=>id==='trace',
    fetch:key=>({...key,owner:'a',runId:'trace',revision:'r1',entry:'POST /check',outcome:'ok',ms:1,reads:0,writes:0,notifications:0})};
  const step={type:'skill',name:'check',capability:{id:'two',implementation:'two.js',revision:'r1'},result:7};
  const inspect=steps=>createDeliveryInspector({entry:'POST /check',source:{...base,traces:{
    flush:()=>({execution:'completed',persistence:'saved'}),load:()=>({runId:'trace',agentName:'clerk',steps})
  }}})('r');
  assert.equal((await inspect([step])).reason,'wrong-capability');
  assert.equal((await inspect([{type:'final'}])).reason,'not-dispatched');
  assert.equal((await inspect([{type:'skill',name:'unknown'}])).finding,'blocked');
  assert.equal((await inspect([{type:'omitted'}])).finding,'blocked');
  assert.equal((await inspect([step,step])).finding,'blocked');
});
