// Local synthetic examples only. No model credentials, arbitrary scripts or automatic approval.
process.env._ENV='local';
const {serverStart, createDeliveryInspector, queryCapabilityImpact, discoverDeliveryChanges, readDeliveryKnowledge, planCapabilityChecks, assessDelivery}=require('@fsiaonma/elpis');

module.exports = function run({id,revision,expected}) {
  const args=process.argv.slice(2);
  if (args.length===1 && /^[a-z0-9][a-z0-9._-]*$/i.test(args[0])) {
    const path = require('node:path');
    const root = path.dirname(require.resolve('@fsiaonma/elpis'));
    return require(path.join(root, 'dist/delivery/project')).runProject(args[0]);
  }
  const directory=require('node:path').resolve('.elpis','inspection');
  const fromApp = require('node:module').createRequire(require('node:path').resolve('package.json'));
  const definitions=fromApp('./elpis.capabilities.json');
  const definition=definitions.find(item=>item.id===id);
  const web=id==='hello.read';
  const conditions=['AC-01','AC-02','AC-03'];
  const rule=conditions.join('+');

  async function webChecks(){
    const service=fromApp('./dist/modules/hello/greet');
    const greet=service.greet;
    let calls=0;
    service.greet=name=>{calls++; return greet(name);};
    process.env.IP='127.0.0.1';
    process.env.PORT='0';
    const app=await serverStart({aiRuntime:false});
    try {
      const url=await app.getUrl();
      const replies=[], effects=[];
      const requestId=require('node:crypto').randomUUID();
      let incident;
      for(const [name,signed] of [['Mina',false],['Mina',true],['Ada',true]]){
        const start=calls, started=Date.now();
        const time=String(Date.now());
        const signature=require('node:crypto').createHash('md5').update('klx05hb3n1c9ujp8uhxbs2ikkiowp212_'+time).digest('hex');
        const response=await fetch(url+'/api/hello?name='+name,{
          headers:signed?{s_t:time,s_sign:signature,'x-request-id':name==='Mina'?requestId:'control'}:{},redirect:'error',signal:AbortSignal.timeout(4000)
        });
        replies.push(await response.json());
        effects.push(calls-start);
        if(signed && name==='Mina') incident=await localInspector({entry:'GET '+new URL(response.url).pathname,
          requestId,ms:Date.now()-started,reads:calls-start,outcome:replies.at(-1).success?'ok':'forbidden'});
      }
      const [denied,first,second]=replies;
      return {entry:'GET /api/hello',incident,requestId,facts:{service:[greet('Mina'),greet('Ada')],
        authorization:[denied.code,first.success,second.success], data:[first.data,second.data],effects}};
    } finally {await app.close();}
  }

  // A separate process can reopen explicit, synthetic receipts. No diagnostic listener.
  function localInspector({entry,requestId,ms,reads,outcome='ok',subject='local',traces,trace}){
    const lookup=args[0]==='--inspect';
    const channel=web?'http':'job';
    const row={app:id,requestId,channel,owner:subject,revision,entry,ms,reads,writes:0,notifications:0,
      outcome,runId:trace?.runId};
    const source={app:id,channel,subject,expectedRevision:revision,traces,
      authorize:key=>key.requestId===requestId,fetch:()=>row,authorizeTrace:runId=>runId===requestId,
      ai:web?undefined:{id,implementation:definition.implementation,skill:'read-stock'}};
    const local=(lookup || args[0]==='--record')?{
      mode:lookup?'inspect':'record',directory,
      answer:web?undefined:{project:()=>/^A1 库存 [0-9]+$/.test(trace?.output)?trace.output:undefined,
        expected:expected.answer}
    }:undefined;
    return createDeliveryInspector({entry:web?'GET /api/hello':'check',source,
      answer:()=>Promise.resolve({actual:trace.output,expected:expected.answer})},local)(requestId);
  }

  async function agentChecks(impact){
    const executions=[];
    const {trace,view,deniedReads,reads,result,incident}=await fromApp('./agent').checkCandidate(executions,
      facts=>localInspector({...facts,entry:'check',requestId:facts.trace.runId}));
    impact.view=view; // Captured while Job context was alive, before returning to the project root.
    const {observeCapabilityRun}=require('@fsiaonma/elpis');
    const {attempts}=observeCapabilityRun(trace,id);
    return {entry:'check',incident,runId:trace.runId,facts:{service:result,authorization:deniedReads,
      data:executions.filter(e=>e.runId===trace.runId).map(e=>e.target),effects:reads,
      dispatch:attempts.length===1?attempts[0].status:undefined,answer:trace.output}};
  }

  async function main(){
    if (!definition || !['stock.read','hello.read'].includes(id)) throw Error('Unexpected sample');
    if(args[0]==='--inspect' && args.length===2) {
      const report=await localInspector({requestId:args[1],subject:web?'local':'member-1'});
      console.log(JSON.stringify(report));
      if(report.finding==='blocked') process.exitCode=2;
      return;
    }
    if(args.length && (args.length!==1 || args[0]!=='--record')) throw Error();
    const impact=queryCapabilityImpact(id,definitions,undefined,{strict:true});
    if(impact.impact.state!=='matched'){
      console.log(JSON.stringify({id,state:'incomplete',gaps:[impact.impact.state],next:'review capability snapshot'}));
      process.exitCode=2;
      return;
    }
    const {entry,runId,incident,requestId,facts}=web?await webChecks():await agentChecks(impact);
    const discovery=discoverDeliveryChanges(definition.analysis.sources,definitions,[impact.view]);
    const routes=discovery.candidate.filter(c=>c.kind==='entry' && c.capability===id).map(c=>c.name);
    const plan=planCapabilityChecks(impact,[{id:rule,behavior:Object.keys(expected),rollback:'restore reviewed source and lock'}]);
    if(web && !routes.includes(entry)) plan.gaps.push('route');
    if(incident?.finding!=='no-fault-observed') plan.gaps.push('inspect');
    const handoff=readDeliveryKnowledge({capability:id,keys:['starter'],role:'local',revision:1},
      [{capability:id,key:'starter',version:1,from:1,roles:['local'],status:'approved',owner:'starter',
        review:'example-only',source:plan.rules,value:'synthetic example',checks:conditions,
        regression:'npm run delivery'}],fact=>fact.source===definition.rules);
    if(handoff.gaps.length) plan.gaps.push('handoff');
    const actual=Object.entries(facts).map(([kind,value])=>({id,revision,rule,kind,value,count:1,passed:true}));
    const result=assessDelivery(plan,revision,null,actual,()=>({
      id,revision,ruleVersion:'starter-1',reviewId:'example-only',reviewer:'fixture',
      expectations:Object.entries(expected).map(([kind,value])=>({rule,kind,value}))
    }));
    console.log(JSON.stringify({id,revision,entry,runId,requestId,routes,scanLimits:discovery.gaps,finding:incident?.finding,scope:'synthetic server checks',rules:plan.rules,checks:handoff.checks,rerun:handoff.facts[0]?.regression,
      ...result,next:result.state==='passed'?'verify remaining SDD conditions':'review failed or missing checks'}));
    if(result.state!=='passed') process.exitCode=1;
  }
  return main().catch(()=>{
    console.log(JSON.stringify({id,state:'incomplete',next:'check local service, authorization, binding and trace'}));
    process.exitCode=2;
  });
};
