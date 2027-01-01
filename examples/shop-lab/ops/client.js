const fs=require('node:fs'),https=require('node:https'),assert=require('node:assert/strict');
const {file,read}=require('./lib');
function client(){
  let cookie='';
  function send(path,form){
    return new Promise((resolve,reject)=>{
      const r=https.request({hostname:'127.0.0.1',port:3178,path,method:form?'POST':'GET',
        ca:fs.readFileSync(file('localhost.pem')),headers:{cookie,origin:'https://127.0.0.1:3178','Content-Type':'application/x-www-form-urlencoded'}},
      res=>{
        if(res.headers['set-cookie'])cookie=res.headers['set-cookie'][0].split(';')[0];
        let html='';res.setEncoding('utf8');res.on('data',s=>html+=s);
        res.on('end',()=>resolve({status:res.statusCode,html,
          output:html.match(/<output>(.*?)<\/output>/)?.[1],
          runId:html.match(/<code>(.*?)<\/code>/)?.[1],
          slot:html.match(/ · ([ab]|dev) · 读取/)?.[1],
          version:html.match(/<small>(v[12]|dev) · /)?.[1],
          reads:Number(html.match(/读取 (\d+) 次/)?.[1])}));
      });
      r.on('error',reject);r.setTimeout(30000,()=>r.destroy());
      r.end(form?new URLSearchParams(form).toString():undefined);
    });
  }
  async function ready(){
    const data=JSON.parse((await send('/ready')).html);
    assert.ok(data.lab && data.lab===read('lab'),'Start npm start in this project');
    return data;
  }
  return {ready,send,login:async actor=>assert.equal((await send('/login',{actor})).status,303),
    lookup:(mode='stock',args={})=>send('/query',{mode,...args})};
}
module.exports=client;
