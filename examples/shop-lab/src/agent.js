process.env._ENV='local';
const {jobStart,TraceService,LangGraphOrchestratorService,queryCapability,observeCapabilityRun}=require('@fsiaonma/elpis');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {stock}=require('./stock');
const {revision}=require('./binding');

// A local Job boots the real scanner. The generated files contain no business rules.
function prepare() {
  const adapters={
    'config/config.local.js':'module.exports={};',
    'config/config.default.js':"module.exports={ai:{guardrail:{blockedPatterns:[/改库存/]},llm:{default:'local',models:{local:{use:require('../src/model')}}}}};",
    'dist/jobs/check.job.js':"module.exports={name:'check',run:ctx=>ctx.input(ctx)};",
    'dist/agents/clerk.agent.js':"module.exports={name:'clerk',skills:['read-stock'],tools:[],prompt:'查库存'};",
    'dist/skills/stock.skill.js':"module.exports=require('../../src/stock.skill');"
  };
  for(const [name,text] of Object.entries(adapters)) {
    fs.mkdirSync(name.slice(0,name.lastIndexOf('/')),{recursive:true});
    if(!fs.existsSync(name)) fs.writeFileSync(name,text,{flag:'wx'});
    else assert.equal(fs.readFileSync(name,'utf8'),text,'Existing adapter differs: '+name);
  }
}
function run(input){
  prepare();
  return jobStart('check',{input,timeoutMs:15000});
}
async function ask(ctx,caller,question,executions){
  const runtime=ctx.get(LangGraphOrchestratorService);
  const start=Date.now();
  const {runId, output}=await runtime.run('clerk',question,{context:{caller:{
    ...caller,onRead:row=>executions.push({...row,revision})
  }}});
  const traces=ctx.get(TraceService);
  assert.equal((await traces.flush(runId)).persistence,'saved');
  const trace=await traces.load(runId);
  assert.equal(trace.runId,runId);
  assert.equal(trace.output,output);
  const step=trace.steps.find(s=>s.type==='skill' && s.name==='read-stock');
  return {trace,traces,result:step?.result,ms:Date.now()-start,revision};
}
function checkCandidate(executions,inspect){
  return run(async ctx=>{
    const view=queryCapability('stock.read',[stock.definition],ctx,{expectedRevision:revision});
    assert.equal(view.bindings[0].verification.state,'matched');
    const clerk={subject:'member-1',warehouse:'north',canRead:true};
    const denied=await ask(ctx,{...clerk,canRead:false},'查 A1',executions);
    assert.equal(observeCapabilityRun(denied.trace,'stock.read').attempts[0].status,'failed');
    const deniedReads=executions.length;
    const facts=await ask(ctx,clerk,'查 A1',executions);
    const incident=await inspect({...facts,subject:clerk.subject,reads:executions.length-deniedReads});
    return {...facts,view,deniedReads,reads:executions.length-deniedReads,incident};
  });
}
module.exports={run,ask,checkCandidate};
