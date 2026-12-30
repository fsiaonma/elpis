const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const {createDeliveryInspector}=require('@fsiaonma/elpis/nest');
it('R33 uses authorized local history only and never probes when connections are forbidden',async()=>{
  const directory=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'auth-'));
  const socket=path.join(directory,'gate');
  let attempts=0,reads=0,allow=true;
  const gate=net.createServer(client=>client.end(allow?'yes':'no'));
  const authorize=()=>new Promise((resolve,reject)=>{
    attempts++;
    net.createConnection(socket).once('data',value=>resolve(String(value)==='yes')).once('error',reject);
  });
  const row={app:'shop',channel:'http',entry:'GET /invoice',owner:'private',revision:'v1',
    ms:1,reads:1,writes:0,notifications:0,outcome:'ok'};
  const source={app:row.app,channel:row.channel,subject:row.owner,expectedRevision:'v1',authorize,
    fetch:({requestId})=>{reads++;return {...row,requestId}}};
  const inspect=(mode,patch={},connection)=>createDeliveryInspector({entry:row.entry,source:{...source,...patch}},
    {directory,mode,connection});
  try{
    await new Promise(resolve=>gate.listen(socket,resolve));
    await inspect('record')('case');
    const file=path.join(directory,fs.readdirSync(directory).find(n=>n.endsWith('.json')));
    const before=fs.readFileSync(file);
    const normal=inspect('inspect');
    assert.equal((await normal('case')).finding,'no-fault-observed');
    const n=attempts;
    const forbidden=inspect('inspect',{},'forbidden');
    const stopped=await forbidden('case');
    assert.deepEqual(stopped,await forbidden('unknown'));
    assert.equal(attempts,n);
    assert.match(stopped.next,/permission/);
    const version=await inspect('inspect',{expectedRevision:'v2'})('case');
    assert.equal(version.reason,'version');
    const absent=await normal('absent');
    fs.writeFileSync(file,'{}');
    assert.deepEqual(await normal('case'),absent);
    fs.writeFileSync(file,before);
    allow=false;
    const denied=await normal('case');
    assert.equal(denied.reason,'denied');
    assert.deepEqual(denied,await normal('absent'));
    await new Promise(resolve=>gate.close(resolve));
    const offline=await normal('case');
    assert.deepEqual(offline,await normal('absent'));
    assert.match(offline.next,/authorization service/);
    for(const r of [denied,offline,version,absent,stopped]){
      assert.equal(r.finding,'blocked');
      assert.doesNotMatch(JSON.stringify(r),/private|invoice|case|shop/);
    }
    assert.equal(reads,1);
    assert.deepEqual(fs.readFileSync(file),before);
  }finally{if(gate.listening)gate.close();fs.rmSync(directory,{recursive:true,force:true})}
});
