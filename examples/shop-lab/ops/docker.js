const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID,createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {read,write,file,request}=require('./lib');
const lab=read('lab');
assert.match(lab||'',/^shop-[0-9a-f]{8}$/,'Start npm start first');
const run=(cmd,args,options={})=>execFileSync(cmd,args,{encoding:'utf8',timeout:180000,...options}).trim();
const docker=(...args)=>run('docker',args);
const label='elpis.local.destination';
function localOnly(){
  const endpoint=process.env.DOCKER_HOST||docker('context','inspect','--format','{{.Endpoints.docker.Host}}');
  assert.ok(endpoint.startsWith('unix://'),'Use a local Docker socket');
}
localOnly();
function preflight(){
  const version=docker('version','--format','{{.Server.Version}}');
  const base=docker('image','inspect','--format','{{.Id}}','node:22-bookworm');
  console.log({engine:version,base,steady:2,peak:3,driver:process.env.SHOP_DEPLOY?'elpis-deploy':'docker'});
  if(process.env.SHOP_INFRA){
    assert.ok(path.isAbsolute(process.env.SHOP_INFRA));
    const home=file('infra');
    const data=JSON.parse(run(process.execPath,[process.env.SHOP_INFRA,'inspect','--provider','docker','--target','local-docker','--json'],
      {env:{PATH:process.env.PATH,HOME:process.env.HOME,ELPIS_INFRA_HOME:home}}));
    const ref=data.resourceRefs[0];
    assert.match(ref,/^report-[0-9a-f-]+$/);
    const report=JSON.parse(fs.readFileSync(path.join(home,'reports',ref+'.json')));
    assert.equal(report.simulated,false);
    assert.equal(report.engineVersion,version);
    console.log('Elpis Infra',ref,report.permissions);
  }
}
function build(version){
  const files=['worker.js','elpis.capabilities.json','package.json','package-lock.json','ops/Dockerfile',
    ...fs.readdirSync('src').filter(f=>f.endsWith('.js')).sort().map(f=>'src/'+f)];
  const hash=createHash('sha256');
  for(const name of files)hash.update(name).update(fs.readFileSync(name));
  const id=hash.digest('hex');
  const tag=lab+'-'+version+'-'+id.slice(0,10);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'shop-image-'));
  try{
    fs.mkdirSync(path.join(tmp,'app/src'),{recursive:true});
    for(const name of files)fs.copyFileSync(name,path.join(tmp,name==='ops/Dockerfile'?'Dockerfile':'app/'+name));
    fs.writeFileSync(path.join(tmp,'app/revision.json'),JSON.stringify({id,version}));
    // Use the installed, locked Node dependencies. No source tree, receipts or keys in the context.
    fs.cpSync(fs.realpathSync('node_modules'),path.join(tmp,'node_modules'),{recursive:true,verbatimSymlinks:true});
    docker('build','--pull=false','--network=none','--label','shop.lesson='+lab,'-t',tag,'-q',tmp);
    const image=docker('image','inspect','--format','{{.Id}}',tag);
    assert.match(image,/^sha256:[a-f0-9]{64}$/);
    const entry={image,id,version,tag};
    write(version,entry);
    write('images',{...read('images',{}),[tag]:image});
    return entry;
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
function config(slot){
  const destination=lab+'-'+slot;
  const home=file('state-'+slot);
  const key='state-'+slot+'/docker-local.json';
  if(!read(key)){
    fs.mkdirSync(home,{recursive:true,mode:0o700});
    const network=docker('network','create','--label',label+'='+destination,
      '--opt','com.docker.network.bridge.host_binding_ipv4=127.0.0.1',destination);
    write(key,{project:destination,destination,network,port:8095,versionPath:'/version',timeoutSeconds:24});
  }
  const c=read(key);
  assert.equal(c.destination,destination);
  const net=JSON.parse(docker('network','inspect',c.network))[0];
  assert.equal(net.Labels[label],destination);
  assert.equal(net.Id,c.network);
  return {c,home};
}
function remove(cid,c){
  assert.match(cid,/^[a-f0-9]{64}$/);
  const obj=JSON.parse(docker('inspect',cid))[0];
  assert.equal(obj.Config.Labels[label],c.destination);
  assert.equal(obj.HostConfig.NetworkMode,c.network);
  docker('rm','-f',cid);
}
function clean(){
  for(const slot of ['a','b']){
    const key='state-'+slot+'/docker-local.json';
    if(!read(key))continue;
    const {c,home}=config(slot);
    const ids=docker('ps','--no-trunc','-aq','--filter','label='+label+'='+c.destination);
    for(const id of ids.split('\n').filter(Boolean))remove(id,c);
    docker('network','rm',c.network);
    fs.renameSync(home,home+'-'+Date.now());
  }
  for(const [tag,image] of Object.entries(read('images',{}))){
    assert.ok(tag.startsWith(lab+'-'));
    const obj=JSON.parse(docker('image','inspect',tag))[0];
    assert.equal(obj.Config.Labels['shop.lesson'],lab);
    assert.equal(obj.Id,image);docker('image','rm',tag);
    const rest=read('images');delete rest[tag];write('images',rest);
  }
}
function managed(slot,build,old,action){
  const {c,home}=config(slot);
  const work=file('plan-'+slot);
  fs.mkdirSync(work,{recursive:true,mode:0o700});
  const cli=process.env.SHOP_DEPLOY;
  assert.ok(path.isAbsolute(cli));
  function invoke(args,digest,code=0){
    const env={PATH:process.env.PATH,HOME:home,ELPIS_DEPLOY_HOME:home,ELPIS_DEPLOY_DOCKER_BIN:run('which',['docker'])};
    if(digest)env.ELPIS_DEPLOY_APPROVAL=digest;
    const task=spawnSync(process.execPath,[cli,...args,'--json','--details'],{cwd:work,env,encoding:'utf8',timeout:90000});
    const data=JSON.parse(task.stdout||'{}');
    write(slot+'-'+args[0]+'-'+randomUUID(),data);
    assert.equal(task.status,code,JSON.stringify(data.result||task.stderr).slice(0,420));
    return {...data.result,report:data.report};
  }
  const wrong=action==='wrong';
  const expected=wrong?old.id:build.id;
  const intent={kind:'release-intent/v1',project:c.project,environment:'local',sourceRevision:expected,
    targets:[{id:'docker',adapter:'docker',artifact:'shop-image',goal:'live',dependsOn:[],destination:c.destination}]};
  fs.writeFileSync(path.join(work,'intent.json'),JSON.stringify(intent));
  const plan=invoke(action==='rollback'?['rollback','--operation-id',old.op]:['plan','--mode','docker-local','--intent','intent.json','--image-id',build.image]);
  const report=plan.report;
  assert.deepEqual(report.config,c);
  assert.equal(report.mode,'docker-local');assert.equal(report.imageId,build.image);
  assert.equal(report.limits.host,'127.0.0.1');assert.equal(report.intent.sourceRevision,expected);
  const release=invoke(['release','--plan-id',plan.planId,'--plan-digest',plan.planDigest,'--request-id','shop-'+randomUUID()],
    plan.planDigest,wrong?20:0);
  const node=release.report.nodes[0];
  console.log(slot,release.operationId,release.status);
  if(wrong){
    assert.equal(release.reasonCode,'version-mismatch');assert.equal(node.recovery,'previous-verified');
    return null;
  }
  assert.equal(invoke(['verify','--operation-id',release.operationId]).status,'succeeded');
  const url=new URL(node.receipt.url);
  assert.equal(url.hostname,'127.0.0.1');
  return {...build,slot,port:Number(url.port),container:node.receipt.container,op:release.operationId};
}
async function native(slot,build,old,action){
  const {c}=config(slot);
  const cid=docker('run','--pull=never','--read-only','--user=65534:65534','--cap-drop=ALL','--security-opt=no-new-privileges',
    '--pids-limit=64','--memory=256m','--memory-swap=256m','--cpus=1','--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=33554432',
    '--network',c.network,'--label',label+'='+c.destination,'--publish','127.0.0.1::8095','-d',build.image);
  try{
    let health;
    for(let n=0;n<48;n++){
      health=docker('inspect','--format','{{.State.Health.Status}}',cid);
      if(health==='healthy')break;
      await new Promise(r=>setTimeout(r,500));
    }
    assert.equal(health,'healthy');
    const address=docker('port',cid,'8095/tcp');assert.match(address,/^127\.0\.0\.1:\d+$/);
    const port=Number(address.split(':')[1]);
    const seen=await request(port);
    assert.equal(seen,build.id);
    if(action==='wrong'){
      assert.notEqual(seen,old.id);remove(cid,c);return null;
    }
    return {...build,slot,port,container:cid};
  }catch(e){remove(cid,c);throw e}
}
module.exports={preflight,build,clean,managed,native,config,remove};
