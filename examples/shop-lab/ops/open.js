// Keep the local desk alive after a one-shot coding session ends.
const {spawn}=require('node:child_process');
const {createServer}=require('node:net');
const {setTimeout:delay}=require('node:timers/promises');
const assert=require('node:assert/strict');
const {read,write,file}=require('./lib');
const fs=require('node:fs');
const client=require('./client')();
const url='http://127.0.0.1:3177/';

async function free(port){
  await new Promise((resolve,reject)=>{
    const probe=createServer();
    probe.once('error',reject);
    probe.listen(port,'127.0.0.1',()=>probe.close(resolve));
  });
}

async function main(){
  // ready checks the pinned certificate and the lab ID in the current folder.
  const existing=await client.ready().catch(()=>null);
  if(process.argv[2]==='close'){
    assert.ok(existing && existing.pid>1 && existing.pid===read('background'),'No managed desk in this folder');
    assert.ok(!read('driver') && !read('route') && !Object.values(existing.busy).some(Boolean),'Finish requests and run npm run stop first');
    process.kill(existing.pid,'SIGTERM');
    fs.rmSync(file('background'));
    return;
  }
  if(!existing){
    await free(3177);
    await free(3178);
    const fd=fs.openSync(file('desk.log'),'a',0o600);
    const child=spawn(process.execPath,['ops/desk.js'],{detached:true,stdio:['ignore',fd,fd]});
    fs.closeSync(fd);
    child.unref();
    try{
      for(let i=0;i<100 && child.exitCode===null;i++){
        await delay(100);
        if((await client.ready().catch(()=>null))?.pid===child.pid){
          write('background',child.pid);
          break;
        }
      }
      assert.equal(read('background'),child.pid,'Startup failed. See .shop/desk.log');
    }catch(err){child.kill();throw err}
  }
  const result=await fetch(url,{signal:AbortSignal.timeout(3000),redirect:'error'});
  assert.ok(result.ok && (await result.text()).includes('/query'),'Desk page unavailable');
  console.log(url);
}
main().catch(err=>{console.error(err.message);process.exitCode=1});
