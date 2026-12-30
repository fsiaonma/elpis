const fs=require('node:fs');
const assert=require('node:assert/strict');
const {serverStart,jobStart,LangGraphOrchestratorService:Runtime,TraceService}=require('@fsiaonma/elpis');
const [topic,stage]=process.argv.slice(2);
const invoke=require('./src/entry');
const tenant='north';
const owner=id=>({a:tenant,b:'south',c:tenant})[id];
async function web(){
  const ledger=fs.existsSync('ledger.json')?JSON.parse(fs.readFileSync('ledger.json')):
    {refund:[],stock:[],sent:[],attempts:[],other:7};
  const effects=[];
  const io={owner,list:t=>['a','b','c'].filter(k=>owner(k)===t),file:()=>effects.push('file'),
    read:id=>{effects.push(id);return {total:{a:2,b:3,c:5}[id],secret:1}},
    done:(key,id)=>ledger[key].includes(id),
    apply(key,id){
      if(key==='sent' && ledger.attempts.push(id)===1){
        fs.writeFileSync('ledger.json',JSON.stringify(ledger));return false;
      }
      ledger[key].push(id);
      fs.writeFileSync('ledger.json',JSON.stringify(ledger));
      return true;
    }};
  const act=x=>invoke({tenant,allowed:stage!=='revoke'},x,io);
  if(topic==='refund' && stage!=='http'){
    const status=await jobStart('retry',{bootstrap:{aiRuntime:false},input:()=>act({id:'a'})});
    return {status,ledger};
  }
  require('./dist/modules/orders.module').handler.act=act;
  const app=await serverStart({aiRuntime:false});
  try{
    assert.throws(()=>app.get(Runtime));
    const post=async input=>{
      const response=await fetch((await app.getUrl())+'/orders',{method:'POST',
        headers:{'content-type':'application/json'},body:JSON.stringify(input)});
      assert.equal(response.status,201);
      return (await response.json()).data;
    };
    if(topic==='refund')return {status:await post({id:'a'}),ledger};
    const one=await post({ids:['a']}),list=await post({offset:1});
    const page=require('./src/page');
    const valid=await page.submit(post,['a','c']);
    assert.deepEqual(effects.splice(0),['a','c','a','c','file']);
    const denied={result:await page.submit(post,['a','b']),effects};
    return {one,list,valid,denied};
  }finally{await app.close()}
}
async function agent(ctx){
  const trace=ctx.get(TraceService);
  const cache=new Map();
  let version=1;
  const ask=async (id,allowed,legacy=false)=>{
    const effects=[];
    const input={id,legacy,date:'2026-04-01'};
    const io={cache,latest:key=>key==='a'?(version===1?'a@1#3':'a@2#9'):key==='c'?'c@1#1':null,
      read:key=>{
        effects.push(key);
        return {id:key[0],citation:key,body:{'a@1#3':'old','a@2#9':'new','c@1#1':'other'}[key],
          tags:Array.from({length:9},(_,i)=>String(i))};
      },
      query:(object,from,to,formula)=>{
        const rows=object==='c'?[[1774972800000,11]]:[
          [1774972799999,100],[1774972800000,10],[1774972800001,-3],[1775059200000,50]];
        const value=rows.filter(([t,v])=>t>=from && t<to && (formula==='net-v2'||v>0)).reduce((n,[,v])=>n+v,0);
        effects.push([object,from,to,formula,value]);return value;
      }};
    const {runId,output}=await ctx.get(Runtime).run('desk','read',{context:{caller:{allowed},io,input}});
    const saved=await trace.flush(runId);
    const record=await trace.load(runId);
    assert.ok(record.steps.some(s=>s.type==='skill' && s.name==='lookup'));
    return {answer:JSON.parse(output),model:observed,effects,saved:saved.persistence==='saved' && record.output===output};
  };
  const allow=['a','c'];
  const first=await ask('a',allow,true);
  version++;
  const current=await ask('a',allow);
  const denied=await ask('a',['c']);
  const other=await ask('c',allow);
  const missing=await ask('z',['z']);
  const page=topic==='report'?invoke({allowed:allow},{date:'2026-04-01',id:'a'},{
    query:(...args)=>{assert.deepEqual(args,current.effects[0].slice(0,4));return current.effects[0][4]}}):null;
  return {first,current,denied,other,missing,page};
}
let observed;
class Local {
  async chat(messages){
    const last=messages.at(-1);
    if(last.role==='tool'){
      const result=JSON.parse(last.content);
      assert.ok(result.ok);
      observed=result.result;
      return {role:'assistant',content:JSON.stringify(observed)};
    }
    return {role:'assistant',content:'',tool_calls:[{id:'local',type:'function',function:{name:'lookup',arguments:'{}'}}]};
  }
}
require('./config/config.default').ai={llm:{default:'local',models:{local:{use:Local}}}};
const result=['knowledge','report'].includes(topic)?jobStart('retry',{input:agent}):web();
result.then(data=>console.log('EVENTS '+JSON.stringify(data))).catch(e=>{console.error(e);process.exitCode=1});
