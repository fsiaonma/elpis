// Local synthetic examples only. No model credentials, arbitrary scripts or automatic approval.
process.env._ENV='local';
const {serverStart, queryCapabilityImpact, planCapabilityChecks, assessDelivery}=require('@fsiaonma/elpis');
const definitions=require('./elpis.capabilities.json');
const {id}=definitions[0];
const web=id==='hello.read';
const revision=web?'hello-v1':'inventory-v2';
const rule='AC-01/02/03';

// Keep fixture expectations independent of the implementation under test.
const expected=web ? {
  service:[{text:'Hello, Mina'},{text:'Hello, Ada'}], authorization:[445,true,true],
  data:[{text:'Hello, Mina'},{text:'Hello, Ada'}], effects:[0,1,1]
} : {
  service:{sku:'A1',available:7}, authorization:0, data:['A1'], effects:1,
  dispatch:'succeeded', answer:'A1 库存 7'
};

async function webChecks(){
  const service=require('./dist/modules/hello/greet');
  const greet=service.greet;
  let calls=0;
  service.greet=name=>{calls++; return greet(name);};
  process.env.IP='127.0.0.1';
  process.env.PORT='0';
  const app=await serverStart({aiRuntime:false});
  try {
    const url=await app.getUrl();
    const replies=[], effects=[];
    for(const [name,signed] of [['Mina',false],['Mina',true],['Ada',true]]){
      const start=calls;
      const time=String(Date.now());
      const signature=require('node:crypto').createHash('md5').update('klx05hb3n1c9ujp8uhxbs2ikkiowp212_'+time).digest('hex');
      const response=await fetch(url+'/api/hello?name='+name,{
        headers:signed?{s_t:time,s_sign:signature}:{},redirect:'error',signal:AbortSignal.timeout(4000)
      });
      replies.push(await response.json());
      effects.push(calls-start);
    }
    const [denied,first,second]=replies;
    return {entry:'GET /api/hello',facts:{service:[greet('Mina'),greet('Ada')],
      authorization:[denied.code,first.success,second.success], data:[first.data,second.data],effects}};
  } finally {await app.close();}
}

async function agentChecks(impact){
  const executions=[];
  const {trace,view,deniedReads,reads,result}=await require('./agent').checkCandidate(executions);
  impact.view=view; // Captured while Job context was alive, before returning to the project root.
  const {observeCapabilityRun}=require('@fsiaonma/elpis');
  const {attempts}=observeCapabilityRun(trace,id);
  return {entry:'check',runId:trace.runId,facts:{service:result,authorization:deniedReads,
    data:executions.filter(e=>e.runId===trace.runId).map(e=>e.target),effects:reads,
    dispatch:attempts.length===1?attempts[0].status:undefined,answer:trace.output}};
}

async function main(){
  const impact=queryCapabilityImpact(id,definitions,undefined,{strict:true});
  if(impact.impact.state!=='matched'){
    console.log(JSON.stringify({id,state:'incomplete',gaps:[impact.impact.state],next:'review capability snapshot'}));
    process.exitCode=2;
    return;
  }
  const {entry,runId,facts}=web?await webChecks():await agentChecks(impact);
  const plan=planCapabilityChecks(impact,[{id:rule,behavior:Object.keys(expected),rollback:'restore reviewed source and lock'}]);
  const actual=Object.entries(facts).map(([kind,value])=>({id,revision,rule,kind,value,count:1,passed:true}));
  const result=assessDelivery(plan,revision,null,actual,()=>({
    id,revision,ruleVersion:'starter-1',reviewId:'example-only',reviewer:'fixture',
    expectations:Object.entries(expected).map(([kind,value])=>({rule,kind,value}))
  }));
  console.log(JSON.stringify({id,revision,entry,runId,scope:'synthetic server checks',rules:plan.rules,
    ...result,next:result.state==='passed'?'verify remaining SDD conditions':'review failed or missing checks'}));
  if(result.state!=='passed') process.exitCode=1;
}
main().catch(()=>{
  console.log(JSON.stringify({id,state:'incomplete',next:'check local service, authorization, binding and trace'}));
  process.exitCode=2;
});
