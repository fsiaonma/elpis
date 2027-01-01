const {record}=require('./lib');
const {observeCapabilityRun}=require('@fsiaonma/elpis');
function inspect(runId){
  const {trace,events,ms,release,image,slot,actor,mode}=record(runId);
  const {attempts}=observeCapabilityRun(trace,'stock.read');
  return {runId,release,image,slot,mode,actor,reads:events.length,scope:events[0]?.scope,
    text:trace.output,ms,capability:attempts.map(a=>[a.revision,a.status]),
    steps:trace.steps.map(s=>[s.type,s.name||'',s.endedAt-s.startedAt])};
}
if(require.main===module)console.log(JSON.stringify(inspect(process.argv[2]),null,2));
module.exports=inspect;
