const assert=require('node:assert/strict');
const {read,write,record}=require('./lib');
const inspect=require('./trace');
const {createFeedbackCandidates,capabilityReviewId,compareCapabilityRuns}=require('@fsiaonma/elpis');
const client=require('./client');
const command=process.argv[2];
const rule={capabilityId:'stock.read',skill:'read-stock',expectedResult:{sku:'A1',available:7},
  business:{target:'A1',scope:'lin:north:read',answer:'A1 库存 7'}};

function compare(first,second){
  const a=record(first), b=record(second);
  assert.ok(a.actor==='lin' && b.actor==='lin' && a.mode==='order' && ['order','ask'].includes(b.mode));
  const [candidate]=createFeedbackCandidates(a.trace,[{runId:first,source:'eval',correction:'Check actor'}],
    ({input,correction})=>({input,expectedText:correction}));
  // Training case only. The owner is specified outside the model, before either request.
  const reviews=[{candidateId:candidate.id,reviewId:capabilityReviewId(candidate,rule),status:'confirmed',reviewerId:'simulated-reviewer'}];
  const pair={candidate,reviews,rule,before:a.trace,after:b.trace,executions:[...a.events,...b.events]};
  const report=compareCapabilityRuns(pair);
  const missing=compareCapabilityRuns({...pair,executions:[...b.events]});
  if(command==='audit'){
    assert.equal(report.outcome,'incomparable');
    assert.equal(a.events[0].scope,'wu:north:read');
    assert.equal(b.events[0].scope,rule.business.scope);
    console.log({owner:rule.business.scope,used:a.events[0].scope,sameRevision:report.outcome});
    return;
  }
  assert.equal(report.outcome,'fixed');
  const result={first,second,before:report.before.verdict,after:report.after.verdict,missing:missing.outcome};
  console.log(result);
  assert.deepEqual([result.before,result.after,result.missing],['scope-mismatch','passed','incomparable']);
}
async function check(){
  const c=client();
  const ready=await c.ready();
  const lookup=async (mode='stock',params={})=>{
    const {html,...data}=await c.lookup(mode,params);
    assert.doesNotMatch(html,/"cost"|:north:read|:south:read/);
    console.log(data);return data;
  };
  if(command==='roles'){
    for(const mode of ['stock','ask']){
      const r=await lookup(mode,{actor:'lin',canRead:true});
      assert.equal(r.status,403);assert.equal(r.reads,0);
    }
  }
  await c.login('lin');
  if(command==='quantity'){
    for(const [qty,re] of [[10,/还差 3/],[6,/够卖/],[7,/够卖/]]){
      assert.match((await lookup('stock',{qty})).output,re);
    }
    assert.match((await lookup()).output,/库存 7/);
  } else if(command==='roles'){
    const r=await lookup();assert.equal(r.status,200);assert.equal(r.reads,1);
    assert.equal((await lookup('stock',{warehouse:'south'})).status,403);
    assert.equal((await c.send('/preference',{action:'save'})).status,303);
    await c.login('wu');assert.doesNotMatch((await c.send('/')).html,/已记住短柄/);
    await c.login('lin');assert.match((await c.send('/')).html,/已记住短柄/);
    await c.send('/preference',{action:'delete'});
    assert.doesNotMatch((await c.send('/')).html,/已记住短柄/);
  } else if(command==='agent'){
    const a=await lookup('ask'),b=await lookup('edit');
    assert.equal(a.output,'A1 库存 7');assert.equal(a.reads,1);
    assert.equal(b.status,403);assert.equal(b.reads,0);
    assert.deepEqual(inspect(b.runId).steps.map(s=>s[0]),['guardrail']);
    console.log(inspect(a.runId),inspect(b.runId));
  } else if(command==='stores'||command==='replicas'){
    const slots=new Set();
    for(const [id,n,other] of [['lin',7,'south'],['nan',3,'north']]){
      await c.login(id);
      for(let i=0;i<4;i++){
        const x=await lookup();slots.add(x.slot);
        assert.equal(x.status,200);assert.equal(x.output,'羊角锤，库存 '+n+' 把，还差 '+(10-n)+' 把');
      }
      assert.equal((await lookup('ask')).output,'A1 库存 '+n);
      for(const mode of ['stock','ask']){
        const x=await lookup(mode,{warehouse:other});
        assert.equal(x.status,403);assert.equal(x.reads,0);
      }
    }
    if(command==='replicas'){
      assert.equal(ready.ports.length,2);assert.deepEqual([...slots].sort(),['a','b']);
    }
  } else if(command==='incident'){
    const good=await lookup('ask'),bad=await lookup('order');
    assert.equal(bad.version,'v1');assert.equal(good.output,bad.output);
    assert.equal(inspect(bad.runId).scope,'wu:north:read');
    write('incident',{first:bad.runId,control:good.runId});
    console.log('npm run trace -- '+bad.runId);
  } else if(command==='audit'||command==='compare'){
    const {first,control}=read('incident');
    console.log(inspect(first));
    if(command==='audit')compare(first,control);
    else {
      const current=await lookup('order');
      assert.equal(current.version,'v2');compare(first,current.runId);
    }
  } else if(command==='slow'){
    const row=inspect((await lookup('slow')).runId);
    console.log(row);
    assert.ok(row.steps.some(([type,name,ms])=>type==='plan'&&ms>=480));
  } else throw Error('Unknown check');
}
check().catch(e=>{console.error(e);process.exitCode=1});
