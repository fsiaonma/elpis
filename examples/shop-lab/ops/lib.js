const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const dir=path.resolve('.shop');
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const file=key=>path.join(dir,key);
const read=(key,fallback)=>fs.existsSync(file(key))?JSON.parse(fs.readFileSync(file(key),'utf8')):fallback;
function write(key,data){
  const tmp=file(randomUUID());
  fs.writeFileSync(tmp,JSON.stringify(data,null,2),{mode:0o600,flag:'wx'});
  fs.renameSync(tmp,file(key));
}
function record(id){
  assert.match(id,/^[0-9a-f-]{36}$/);
  const row=read('trace-'+id);
  assert.equal(row?.trace.runId,id,'Unknown runId');
  return row;
}
async function request(port,data){
  assert.ok(Number.isInteger(port)&&port>0&&port<65536);
  const r=await fetch('http://127.0.0.1:'+port+(data?'/lookup':'/version'),{
    method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,
    redirect:'error',signal:AbortSignal.timeout(25000)
  });
  assert.equal(r.status,200);
  return data?r.json():r.text();
}
module.exports={file,dir,read,write,record,request};
