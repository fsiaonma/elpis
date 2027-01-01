const fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync,spawn}=require('node:child_process');
const {read,write,file,request}=require('./lib');
const client=require('./client');
const action=process.argv[2];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const c=client();
async function verify(worker){
  const {port,id,version}=worker;
  assert.equal(await request(port),id);
  const query=(actor,opts={})=>request(port,{actor,qty:10,sku:'A1',mode:'stock',...opts});
  for(const [actor,n,other] of [['lin',7,'south'],['nan',3,'north']]){
    const r=await query(actor);
    assert.equal(r.status,200);
    assert.equal(r.output,'羊角锤，库存 '+n+' 把，还差 '+(10-n)+' 把');
    assert.equal((await query(actor,{warehouse:other})).reads,0);
  }
  assert.equal((await query('guest')).status,403);
  const test=await query('lin',{mode:'order'});
  assert.equal(test.record.events[0].scope,(version==='v1'?'wu':'lin')+':north:read');
}
async function waitForIdle(slot){
  for(let n=0;n<150;n++){
    if(!(await c.ready()).busy[slot])return;
    await delay(200);
  }
  throw Error('Requests still running');
}
function gate(){
  const run=args=>execFileSync('npm',['run',...args],{encoding:'utf8',timeout:60000});
  const last=text=>JSON.parse(text.trim().split('\n').at(-1));
  const ticket=last(run(['delivery','--','--record']));
  assert.equal(ticket.state,'passed');
  const saved=last(run(['delivery:inspect','--',ticket.runId]));
  assert.ok(saved.history && saved.run.runId===ticket.runId && saved.run.reads===1 && saved.run.writes===0);
  write('gate-'+action,ticket);
  console.log('Delivery verified',ticket.runId);
}
async function change(){
  const docker=require('./docker');
  const old=read('route',[]);
  const driver=process.env.SHOP_DEPLOY?'managed':'native';
  if(action==='preflight')return docker.preflight();
  if(action==='stop'){
    write('route',[]);
    for(const slot of ['a','b'])await waitForIdle(slot);
    docker.clean();
    fs.rmSync(file('route'),{force:true});
    write('driver',null);
    console.log('Local release retired. The desk is back in dev mode.');return;
  }
  const before=action==='rollback'?'v2':'v1';
  if(action==='deploy'){
    assert.ok(!old.length&&!read('driver'),'Run npm run stop before a fresh deployment');
    write('driver',driver);
  }else{
    assert.equal(read('driver'),driver,'Use the same driver throughout this exercise');
    assert.ok(old.length===2 && old.every(s=>s.version===before),'Unexpected live version');
  }
  const version=['deploy','rollback'].includes(action)?'v1':'v2';
  let build;
  if(action==='rollback'){
    build=read('v1');assert.equal(build.version,'v1');
  }else{
    assert.equal(require('../src/binding').revision,'store-'+version);
    assert.equal(require('../src/stores').south,3);
    gate();build=docker.build(version);
  }
  console.log(driver,action,build.id);
  let active=[...old];
  for(const slot of action==='wrong'?['a']:['a','b']){
    const current=active.find(w=>w.slot===slot);
    const remaining=active.filter(w=>w!==current);
    if(current){
      assert.equal(remaining.length,1);
      await verify(remaining[0]);
      write('route',remaining);
      await waitForIdle(slot);
    }
    const next=await docker[driver](slot,build,current,action);
    if(action==='wrong'){
      assert.equal(next,null);
      await verify(current);
      write('route',active);
      console.log('version-mismatch · previous-verified');return;
    }
    await verify(next);
    active=[...remaining,next];
    write('route',active);
    if(current && driver==='native')docker.remove(current.container,docker.config(slot).c);
  }
  assert.equal(active.length,2);
  for(const w of active)await verify(w);
  write('release-'+action,active);
}
async function monitor(){
  await c.login('lin');
  const samples=[];
  const start=Date.now();
  let ended=false;
  const child=spawn(process.execPath,[__filename,action,'--switch'],{stdio:'inherit'});
  const done=new Promise(resolve=>child.once('exit',code=>{ended=true;resolve(code)}));
  do{
    try{
      const {status,version,slot,output}=await c.lookup();
      samples.push({ms:Date.now()-start,status,version,slot,output});
    }catch(e){samples.push({ms:Date.now()-start,error:e.message})}
    await delay(150);
  }while(!ended);
  const code=await done;
  const expected=action==='upgrade'?'v2':'v1';
  const end=await c.lookup();
  const bad=samples.filter(s=>s.status!==200 || s.output!=='羊角锤，库存 7 把，还差 3 把' ||
      !['a','b'].includes(s.slot) || !(action==='wrong'?['v1']:['v1','v2']).includes(s.version));
  const summary={action,code,expected,actual:end.version,probes:samples.length,failed:bad.length};
  write('window-'+action,{...summary,samples});
  console.log(summary);
  assert.equal(code,0);assert.equal(end.status,200);assert.equal(end.version,expected);
  assert.equal(bad.length,0);
}
async function main(){
  assert.ok(['preflight','deploy','wrong','upgrade','rollback','stop'].includes(action));
  await c.ready();
  if(process.argv[3]==='--switch')return change();
  const lock=file('release.lock');
  fs.writeFileSync(lock,String(process.pid),{flag:'wx'});
  try{
    if(['wrong','upgrade','rollback'].includes(action))await monitor();
    else await change();
  }finally{fs.unlinkSync(lock)}
}
main().catch(err=>{console.error(err);process.exitCode=1});
