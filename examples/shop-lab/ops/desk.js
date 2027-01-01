const http=require('node:http'),https=require('node:https'),fs=require('node:fs');
const {fork,execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {file,read,write,request}=require('./lib');
const {page,labels}=require('./page');
const sessions=new Map();
let cursor=0;
const busy=new Map();
function local(data){
  return new Promise((resolve,reject)=>{
    const p=fork('worker.js',[],{timeout:25000});
    p.on('message',resolve);p.on('error',reject);
    p.on('exit',()=>reject(Error('Local worker stopped')));
    p.send(data);
  });
}
async function query(data){
  const slots=read('route',null);
  if(slots && !slots.length)throw Error('No service');
  const host=slots?.[cursor++%slots.length];
  const slot=host?.slot||'dev';
  busy.set(slot,(busy.get(slot)||0)+1);
  try{
    const {record,...result}=host?await request(host.port,data):await local(data);
    result.slot=slot;
    result.release=host?.version||'dev';
    if(record){
      if(!/^[0-9a-f-]{36}$/.test(result.runId)||record.trace.runId!==result.runId)throw Error('Invalid trace');
      write('trace-'+result.runId,{...record,slot,release:result.release,image:host?.id});
    }
    return result;
  }finally{busy.set(slot,busy.get(slot)-1)}
}
async function serve(req,res){
  const protocol=req.socket.encrypted?'https':'http';
  const host='127.0.0.1:'+req.socket.localPort;
  const deny=(code=403)=>res.writeHead(code).end();
  if(req.headers.host!==host)return deny();
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
  if(req.method==='GET' && req.url==='/ready'){
    const ports=read('route',[]).map(h=>h.port);
    return res.end(JSON.stringify({lab:read('lab'),pid:process.pid,busy:Object.fromEntries(busy),ports}));
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const token=req.headers.cookie?.match(/(?:^|;\s*)shop=([^;]+)/)?.[1];
  const actor=sessions.get(token)||'guest';
  const render=(a,q=10,k='A1')=>res.end(page(actor,actor==='lin'&&read('preference',false),a,q,k));
  if(req.method==='GET' && req.url==='/')return render();
  if(req.method!=='POST'||req.headers.origin!==protocol+'://'+host)return deny();
  let raw='';
  for await (const b of req){raw+=b;if(raw.length>2048)return deny(413)}
  const body=Object.fromEntries(new URLSearchParams(raw));
  if(req.url==='/login'&&Object.hasOwn(labels,body.actor)){
    sessions.delete(token);
    const key=randomUUID();
    sessions.set(key,body.actor);
    res.setHeader('Set-Cookie','shop='+key+'; Path=/; HttpOnly; SameSite=Strict'+(req.socket.encrypted?'; Secure':''));
    return res.writeHead(303,{location:'/'}).end();
  }
  if(req.url==='/preference'&&actor==='lin'&&['save','delete'].includes(body.action)){
    if(body.action==='delete')fs.rmSync(file('preference'),{force:true});
    else write('preference',true);
    return res.writeHead(303,{location:'/'}).end();
  }
  if(req.url!=='/query')return deny();
  const {sku='A1',qty='10',mode='stock',warehouse}=body;
  if(!['stock','ask','edit','order','slow'].includes(mode))return deny(400);
  const answer=await query({actor,sku,qty:Number(qty),warehouse,mode});
  res.statusCode=answer.status;
  render(answer,qty,sku);
}
function handler(req,res){serve(req,res).catch(e=>{console.error(e.message);res.writeHead(503).end()})}
if(!read('lab'))write('lab','shop-'+randomUUID().slice(0,8));
const key=file('localhost.key'),cert=file('localhost.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},handler).listen(3178,'127.0.0.1');
http.createServer(handler).listen(3177,'127.0.0.1',()=>console.log('http://127.0.0.1:3177/ · TLS tests on 3178'));
