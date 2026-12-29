// Attach only in a disposable child. No HTTP route exposes audit data.
const {queryCapability,TraceService,observeCapabilityRun} = require('@fsiaonma/elpis');
const {lookup,reads} = require('./dist/modules/resume/service');
module.exports = app => process.on('message',async ({runId})=>{
  if(!runId) return process.send({count:reads.length});
  const service = app.get(TraceService);
  const status = await service.flush(runId);
  const trace = await service.load(runId);
  const {bindings} = queryCapability('resume.read',[lookup.definition],app,{expectedRevision:'resume-v1'});
  process.send({status,binding:bindings[0].verification.state,
    attempts:observeCapabilityRun(trace,'resume.read').attempts,answer:trace.output,
    targets:reads.filter(r=>r.runId===runId).map(r=>r.id),
    result:trace.steps.find(s=>s.type==='skill')?.result});
});
