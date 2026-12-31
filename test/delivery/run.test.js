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
      access:{scope:'store:a',authorize:()=>true}, authorizeTrace:id=>id===runId,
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
    assert.equal((await inspect()).state,'unknown');
    saved.steps=[{type:'final'}];
    assert.equal((await inspect()).state,'not-dispatched');
    saved=null;
    assert.equal((await inspect()).state,'unknown');
    delete row.runId;
    row.outcome='forbidden';
    assert.equal((await inspect({ai:undefined,traces:undefined})).outcome,'forbidden');
    await traces.onModuleDestroy();
  });
});

it('VD-04 scopes real Elpis HTTP evidence and never promotes a historical read', async function() {
  this.timeout(20000);
  const fs=require('node:fs'), path=require('node:path');
  const {NestFactory}=require('@nestjs/core');
  const {AppModule}=require(path.join(path.dirname(require.resolve('@fsiaonma/elpis')),'dist/app.module'));
  const home=process.cwd(), tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vd-http-'));
  const access={scope:'tenant:a',authorize:()=>true,present:()=> 'public'};
  const ai={id:'stock.read',implementation:'stock.js#read',skill:'lookup'};
  const fixture=(file,value)=>{
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,'module.exports={};');
    Object.assign(require(path.resolve(file)),value);
  };
  let app, reads=0;
  try {
    process.chdir(tmp);
    class Local {
      async chat(messages) {
        return messages.at(-1).role==='tool'?{role:'assistant',content:'secret'}:
          {role:'assistant',content:'',tool_calls:[{id:'a',type:'function',function:{name:'lookup',arguments:'{}'}}]};
      }
    }
    fixture('config/config.local.js',{});
    fixture('config/config.default.js',{ai:{access:()=>access,llm:{default:'local',models:{local:{use:Local}}}}});
    fixture('dist/agents/buyer.agent.js',{name:'buyer',skills:['lookup'],tools:[],prompt:'check'});
    fixture('dist/skills/lookup.skill.js',{name:'lookup',description:'stock',inputSchema:{type:'object'},
      capability:{definition:{...ai,skills:['lookup']},revision:'v1'},execute:async()=>{reads++;return 7;}});
    app=await NestFactory.create(AppModule.register(),{logger:false,abortOnError:false});
    await app.init();
    const http=require('supertest')(app.getHttpServer());
    const web=await http.get('/api/project/list').expect(200);
    const record={app:'shop',requestId:'one',channel:'http',owner:'a',revision:'v1',entry:'GET /api/project/list',
      outcome:web.body.code===0?'ok':'failed',ms:1,reads:0,writes:0,notifications:0};
    const base={...record,subject:'a',expectedRevision:'v1',authorize:()=>true,fetch:()=>record};
    assert.equal((await readDeliveryRun(base)).state,'observed');
    const response=await http.post('/api/ai/agent/run').send({agent:'buyer',input:'lookup'}).expect(201);
    const {runId}=response.body.data;
    assert.equal(reads,1);
    const traces=app.get(TraceService);
    const source={...base,ai,access,traces,fetch:()=>({...record,entry:'POST /api/ai/agent/run',runId,reads})};
    const read=patch=>readDeliveryRun({...source,...patch});
    assert.equal((await read()).state,'observed');
    assert.equal((await read({ai:{...ai,id:'order.read'}})).state,'wrong-capability');
    const {createDeliveryInspector}=require('@fsiaonma/elpis/nest');
    const local=(mode,patch={})=>createDeliveryInspector({entry:'POST /api/ai/agent/run',source:{...source,...patch}},
      {mode,directory:path.join(tmp,'history')})('one');
    const wrong={ai:{...ai,id:'order.read'}};
    assert.equal((await local('record',wrong)).reason,'wrong-capability');
    const offline={...wrong,traces:undefined,fetch:()=>assert.fail()};
    const replay=await local('inspect',offline);
    assert.equal(replay.history,true);
    assert.equal(replay.reason,'wrong-capability');
    assert.deepEqual([replay.run?.entry,replay.run?.revision,replay.run?.runId],
      ['POST /api/ai/agent/run','v1',runId]);
    assert.doesNotMatch(JSON.stringify(replay),/secret|tenant|stock\.js/);
    assert.equal((await local('inspect',{...offline,authorize:()=>false})).reason,'denied');
    assert.equal((await local('inspect',{...offline,access:{...access,authorize:()=>false}})).reason,'denied');
    assert.equal((await local('inspect',{...offline,expectedRevision:'v2'})).reason,'version');
    const [stored]=fs.readdirSync('history');
    assert.doesNotMatch(fs.readFileSync(path.join('history',stored),'utf8'),/secret|tenant|wrong-capability|finding/);
    assert.equal((await read({access:{...access,scope:'tenant:b'}})).state,'denied');
    assert.equal((await read({access:{...access,authorize:()=>false}})).state,'denied');
    assert.equal((await read({app:'other'})).state,'denied');
    const restarted={flush:async()=>undefined,load:id=>traces.load(id)};
    assert.equal((await read({traces:restarted})).state,'unknown');
    const historical=await read({traces:restarted,history:true});
    assert.equal(historical.state,'historical');
    assert.doesNotMatch(JSON.stringify(historical),/saved|completed|secret|tenant/);
  } finally {
    if (app) await app.close();
    process.chdir(home);
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});

it('VD-04 requires an independent link for ownerless summaries even after receipt eviction',async function(){
  this.timeout(15000);
  const store=new Map();
  const traces=new TraceService({save:async r=>store.set(r.runId,r),load:async id=>store.get(id)},
    {get:()=>({mode:'summary'})});
  try {
    const ai={id:'stock.read',implementation:'stock.js#read',skill:'lookup'};
    const runId=traces.createRun({agentName:'buyer',input:'private'});
    traces.addStep(runId,{type:'skill',name:'lookup',capability:{...ai,revision:'v1'}});
    traces.finalize(runId,'private');
    const key={app:'shop',requestId:'request',channel:'job'};
    const source={...key,ai,traces,subject:'a',expectedRevision:'v1',authorize:()=>true,
      fetch:()=>({...key,owner:'a',runId,revision:'v1',entry:'check',ms:1,outcome:'ok',reads:1,writes:0,notifications:0})};
    assert.equal((await readDeliveryRun(source)).state,'denied');
    source.authorizeTrace=(id,k,subject)=>id===runId && k.requestId==='request' && subject==='a';
    assert.equal((await readDeliveryRun(source)).state,'observed');
    for(let i=0;i<1024;i++){
      const other=traces.createRun({agentName:'other',input:''});
      traces.finalize(other,'');
      await traces.flush(other);
    }
    assert.equal(await traces.flush(runId),undefined);
    assert.equal((await readDeliveryRun({...source,history:true})).state,'historical');
    assert.equal((await readDeliveryRun({...source,history:true,authorizeTrace:()=>false})).state,'denied');
  } finally { await traces.onModuleDestroy(); }
});
