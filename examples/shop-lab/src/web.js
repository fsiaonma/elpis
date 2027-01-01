const {stock,actors}=require('./stock');
const shortage=require('./order');
const {bind}=require('./binding');
const agent=require('./agent');
const stores=require('./stores');

async function lookup({actor,warehouse,sku,qty,mode}) {
  const home=actors.get(actor);
  const events=[];
  const denied={status:403,output:'无权查货',reads:0};
  if(!home || (warehouse && warehouse!==home) || !Object.hasOwn(stores,home))return denied;
  if(!Number.isSafeInteger(qty)||qty<1||qty>9999)return {status:400,output:'数量填 1 至 9999',reads:0};
  if(sku!=='A1' && mode!=='stock')return {status:404,output:'查不到',reads:0};
  const training=mode==='order';
  const caller={subject:bind(actor,training),warehouse:home,canRead:true};
  if(mode==='stock'){
    try{
      const item=await stock.invoke({sku},{...caller,onRead:e=>events.push(e)});
      const gap=shortage(qty,item.available);
      const text=gap===null?'':gap>0?'，还差 '+gap+' 把':'，够卖';
      return {status:200,output:'羊角锤，库存 '+item.available+' 把'+text,reads:events.length};
    } catch(e){
      if(e.code==='CAPABILITY_FORBIDDEN')return denied;
      if(!['CAPABILITY_NO_RESULT','CAPABILITY_INVALID_INPUT'].includes(e.code))throw e;
      return {status:404,output:'查不到',reads:events.length};
    }
  }
  const question={ask:'查 A1',order:'查 A1',edit:'改库存',slow:'[slow] 查 A1'}[mode];
  if(!question || (training && actor!=='lin'))return denied;
  return agent.run(async ctx=>{
    const {trace,ms}=await agent.ask(ctx,caller,question,events);
    const blocked=trace.steps.some(s=>s.type==='guardrail');
    return {status:blocked?403:200, output:blocked?'拒绝修改库存':trace.output, reads:events.length,
      runId:trace.runId,record:{trace,events,ms,mode,actor,sku,warehouse:home}};
  });
}
module.exports={lookup};
