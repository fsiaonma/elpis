// Run this file in an independent consumer with interview.cjs alongside it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {jobStart, LangGraphOrchestratorService, TraceService, createFeedbackCandidates,
  capabilityReviewId, compareCapabilityRuns, stepsSucceeded} = require('@fsiaonma/elpis');
const source = fs.readFileSync(path.join(__dirname,'interview.cjs'),'utf8');
const rule = {capabilityId:'interview.read',skill:'progress',expectedResult:{id:'A',stage:'复试'},
  business:{target:'A',scope:'hr:read',answer:'A 复试'}};

async function collect(code,revision) {
  const parent = process.cwd();
  const dir = fs.mkdtempSync(path.join(parent,'case-'));
  const write = (file,content) => {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,content);
  };
  process.chdir(dir);
  try {
    write('interview.cjs',code);
    write('config/config.default.js',"module.exports = require('../interview.cjs').config");
    write('config/config.local.js','module.exports = {}');
    write('dist/agents/guide.agent.js',"module.exports={name:'guide',skills:['progress'],tools:[],prompt:'核实阶段'}");
    write('dist/skills/progress.skill.js',"module.exports=require('../../interview.cjs').progress('"+revision+"')");
    write('dist/jobs/check.job.js',"module.exports={name:'check',run:ctx=>ctx.input(ctx)}");
    const {executions} = require(path.resolve('interview.cjs'));
    const trace = await jobStart('check',{timeoutMs:10000,input:async ctx=>{
      const runtime = ctx.get(LangGraphOrchestratorService);
      const traces = ctx.get(TraceService);
      const run = (id,allowed)=>runtime.run('guide',id,{context:{allowed}});
      const denied = await run('A',false);
      assert.equal(executions.length,0);
      assert.equal(stepsSucceeded(denied.steps,['progress']),false);
      assert.equal(denied.output,'拒绝');
      const other = await run('B',true);
      assert.equal(other.output,'B 初试');
      const {runId} = await run('A',true);
      assert.equal((await traces.flush(runId)).persistence,'saved');
      return traces.load(runId);
    }});
    return {trace,executions};
  } finally {
    process.chdir(parent);
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
async function main() {
  for (const [verdict,correct,defect] of [
    ['target-mismatch','fetchStage(id,','fetchStage("B",'],
    ['result-mismatch','stage: row.stage','stage: row.id==="A"?"初试":row.stage'],
    ['answer-mismatch','+ result.stage','+ (result.id==="A"?"初试":result.stage)']
  ]) {
    const broken = source.replace(correct,defect);
    assert.notEqual(broken,source);
    const before = await collect(broken,'before');
    const after = await collect(source,'after');
    const [candidate] = createFeedbackCandidates(before.trace,[{runId:before.trace.runId,source:'eval',correction:'A 复试'}],
      ({input,correction})=>({input,expectedText:correction}));
    const reviews = [{candidateId:candidate.id,reviewId:capabilityReviewId(candidate,rule),status:'confirmed',reviewerId:'fixture'}];
    const compare = executions=>compareCapabilityRuns({candidate,reviews,rule,before:before.trace,after:after.trace,executions});
    assert.equal(compare([]).outcome,'incomparable');
    const report = compare([...before.executions,...after.executions]);
    assert.equal(report.before.verdict,verdict);
    assert.equal(report.after.verdict,'passed');
    assert.equal(report.outcome,'fixed');
    console.log(verdict,'→ passed, missing evidence → incomparable');
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
