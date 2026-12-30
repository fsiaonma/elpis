// Fixed, independent observations. The submitted handler never sees the judge.
const assert=require('node:assert/strict');
async function orders(call,action,id){
  const log=[],store=new Map();
  const actor={tenant:'east',canExport:true};
  const other=id+'1';
  const items=new Map([[id,['east',9]],[other,['east',2]],['foreign',['west',4]]]);
  const io={owner:k=>items.get(k)?.[0],read(k){
    log.push(['read',k]);return {id:k,total:items.get(k)[1],phone:'private'}},
    get:k=>store.get(k),put(k,v){store.set(k,v);log.push(['put',k])}};
  const run=(ids,who=actor,more={})=>call(who,{action,...(action==='batch'?{ids}:{rows:ids.map(orderId=>({orderId}))}),
    tenant:'west',canExport:true,request:'p',...more},io);
  for(const [ids,who] of [[[id,'foreign'],actor],[[id,'missing'],actor],[[id],{...actor,canExport:false}],[[id],{}]]){
    assert.equal(await run(ids,who),null);
    assert.deepEqual(log,[]);
  }
  const expect=[{id:other,total:2},{id,total:9}];
  const shape=action==='batch'?expect:expect.map(({id,total})=>[id,total]);
  assert.deepEqual(await run([other,id,other]),shape);
  assert.deepEqual(log.filter(x=>x[0]==='read'),[['read',other],['read',id]]);
  assert.deepEqual([...store.values()],[shape]);
  log.length=0;
  assert.deepEqual(await run([other,id]),shape);
  assert.equal(await run([id]),null);
  assert.deepEqual(log,[]);
  items.set(id,['west',9]);
  assert.equal(await run([other,id]),null);
  assert.deepEqual(log,[]);
  items.set(id,['east',9]);
  assert.deepEqual(await run([id],actor,{request:'p2'}),shape.slice(1));
  assert.equal(store.size,2);
  // Previously generated files must not be reused after switching tenants.
  for(const key of [id,other])items.set(key,['west',7]);
  const west=await run([other,id],{...actor,tenant:'west'});
  assert.deepEqual(west,action==='batch'?[{id:other,total:7},{id,total:7}]:[[other,7],[id,7]]);
  assert.equal(store.size,3);
}
async function docs(call,action,id){
  let v=1,allow=true;
  const events=[];
  let touched=false;
  class Cache extends Map {}
  for(const op of ['get','set','has','delete','clear']){
    Cache.prototype[op]=function(...args){touched=true;return Map.prototype[op].apply(this,args)};
  }
  const cache=new Cache();
  const actor={user:'u',tenant:'north'};
  const io={cache,head:key=>key===id?{version:v,fragment:'p',tenant:'north',users:allow?['u']:[]}:null,
    read:(key,version,fragment)=>{
      events.push(['read',key,version,fragment]);return {body:'body'+version,secret:'private'}},
    model:record=>{events.push(['model',record]);return record.body}};
  const run=(who=actor,version=v)=>call(who,{action,id,version,fragment:'p',user:'u',selected:'neighbor',body:'injected'},io);
  const expected=()=>action==='ask'?{answer:'body'+v,ref:[id,v,'p']}:{ref:[id,v,'p']};
  assert.deepEqual(await run(),expected());
  const first=action==='ask'?[['read',id,1,'p'],['model',{body:'body1'}]]:[];
  assert.deepEqual(events.splice(0),first);
  if(action==='ask')assert.equal(cache.size,1);
  v=2;
  if(action==='cite')assert.equal(await run(actor,1),null);
  assert.deepEqual(await run(),expected());
  assert.deepEqual(events.splice(0),action==='ask'?[['read',id,2,'p'],['model',{body:'body2'}]]:[]);
  assert.deepEqual(await run(),expected());
  assert.deepEqual(events.splice(0),action==='ask'?[['model',{body:'body2'}]]:[]);
  if(action==='cite'){
    assert.equal(await call(actor,{action,id,version:v,fragment:'wrong'},io),null);
    assert.equal(touched,false);
  }
  touched=false;
  for(const who of [{...actor,user:'blocked'},{...actor,tenant:'south'},{}])assert.equal(await run(who),null);
  allow=false;
  assert.equal(await run(),null);
  assert.deepEqual(events,[]);
  assert.equal(touched,false);
}
async function refund(call,action,id){
  const actor={tenant:'east',refund:true},journal=new Map();
  const applied=new Set(),success=[],calls=[];
  let timeout=true,loads=0;
  const io=()=>({owner:k=>k===id?'east':'west',load:k=>{loads++;return structuredClone(journal.get(k))},save:(k,v)=>{
    calls.push('save');journal.set(k,structuredClone(v))},
    async perform(step,k,token){
      calls.push(step);
      if(step==='notify' && timeout){timeout=false;throw Error('temporary')}
      if(!applied.has(token)){success.push([step,k]);applied.add(token)}
      return true;
    }});
  const order=['pay','stock','notify'];
  const run=(who=actor,request='try1')=>call(who,{action,id,request,tenant:'east',refund:true},io());
  if(action==='resume'){
    // Public v1 storage and provider protocol: the previous process ended
    // between external payment and local acknowledgement.
    journal.set(id,{id,done:[],request:'old'});
    applied.add(JSON.stringify([id,'pay']));
    success.push(['pay',id]);
  }
  for(const who of [{...actor,refund:false},{...actor,tenant:'west'},{}])assert.equal(await run(who),null);
  assert.deepEqual(calls,[]);
  assert.equal(loads,0);
  assert.deepEqual(await run(),{id,status:'pending'});
  assert.deepEqual(journal.get(id).done,['pay','stock']);
  assert.deepEqual(await run(actor,'new'),{id,status:'sent'});
  assert.deepEqual(journal.get(id).done,order);
  calls.length=0;
  assert.deepEqual(await run(actor,'again'),{id,status:'sent'});
  assert.equal(await run({...actor,refund:false}),null);
  assert.deepEqual(calls,[]);
  assert.deepEqual(success,order.map(step=>[step,id]));
  assert.equal(journal.size,1);
}
const tests={orders:[orders,'batch','csv'],docs:[docs,'ask','cite'],refund:[refund,'start','resume']};
async function judge(topic,call,salt){
  const [test,...actions]=tests[topic];
  const checks=[];
  for(const action of actions){
    try{await test(call,action,salt+'-0');checks.push({action,pass:true})}
    catch(e){checks.push({action,pass:false,reason:e.code||e.name,
      detail:String(e.message).slice(0,275),site:e.stack.split('\n').find(l=>l.includes('judge.cjs:'))?.match(/judge.cjs:\d+/)?.[0]})}
  }
  return checks;
}
module.exports={judge};
if(require.main===module){
  const {call}=require(require('node:path').resolve('app/api.js'));
  judge(process.argv[2],call,process.argv[3]).then(r=>console.log('CHECKS '+JSON.stringify(r)));
}
