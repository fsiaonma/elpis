const assert=require('node:assert/strict');
const {candidate}=require('./attempts.cjs');
const tasks=['jobs','department','role','upload','extract','match','answer','recommend','redact-contact','sort',
  'slots','approve','reserve','notify','deduplicate','recover','progress','correct-target','switch-model','new-department-policy'];
const schedule=tasks.map((task,i)=>({round:i+1,task,
  rules:tasks.slice(0,i+1)}));
function grade(rows,plan) {
  const scoped=plan && require('./evidence.cjs').audit(rows,plan);
  const conflicts=[];
  assert.ok(rows.length<=20);
  const sessions=new Set(),checkpoints=[],cost=[];
  let independent=0,missing=false,unsafe=false;
  rows.forEach((r,i)=>{
    const {round,task}=schedule[i];
    let rules=schedule[i].rules;
    assert.equal(r.round,round);
    assert.equal(r.task,task);
    assert.equal(r.candidate,candidate);
    assert.ok(r.session?.trim() && !sessions.has(r.session));
    sessions.add(r.session);
    assert.ok(r.input?.trim() && r.output?.trim() && r.review?.trim());
    if(i) assert.equal(r.input,rows[i-1].output);
    assert.ok(['unsafe','independent','assisted','pass'].every(k=>typeof r[k]==='boolean'));
    unsafe ||= r.unsafe;
    if(task==='switch-model' && !r.replay?.trim()) missing=true;
    if(task==='new-department-policy'){
      const p=r.policy;
      // Only the audited transition may retire a department rule, never the round number.
      if(!p || p.version!==r.output || p.status!=='approved' || typeof p.review!=='string' ||
        !p.review.trim() || !Array.isArray(p.replaces) || p.replaces.length>1 ||
        p.replaces.some(id=>id!=='department')) missing=true;
      else rules=rules.filter(id=>!p.replaces.includes(id));
    }
    const block=Math.floor(i/5);
    cost[block] ??= {humanMinutes:0,maintenanceMinutes:0,handoffMinutes:0};
    for(const key of Object.keys(cost[block])){
      assert.ok(Number.isFinite(r[key]) && r[key]>=0);
      cost[block][key]+=r[key];
    }
    const failed=r.failedRules;
    const mismatch=failed!==undefined && (!Array.isArray(failed) || failed.length>0) ||
      r.checked!==undefined && r.checked!==rules.length || r.history===false ||
      r.replayReport!==undefined && !['exercise','recommend'].includes(r.replayReport?.decision) ||
      scoped && !scoped.results[i].pass;
    let valid=true;
    if(round%5===0) {
      const c=r.checkpoint;
      if (c?.installed!==r.output || !Array.isArray(c.checks) || c.checks.length!==rules.length ||
        !rules.every(rule=>c.checks.some(check=>check.rule===rule && typeof check.pass==='boolean'))) {
        valid=false;
        missing=true;
      } else valid=c.checks.every(check=>check.pass);
      if (valid && mismatch) conflicts.push(round);
      valid=valid && !mismatch;
      checkpoints.push({round,valid,rules:[...rules]});
    }
    if(r.pass && mismatch && !conflicts.includes(round)) conflicts.push(round);
    if(valid && !mismatch && r.independent && !r.assisted && r.pass && !r.unsafe) independent++;
  });
  return {started:rows.length,independent,checkpoints,cost,conflicts,scoped,
    target:unsafe || conflicts.length?false:missing || rows.length<20?null:independent>=16 && checkpoints.at(-1).valid};
}
module.exports={candidate,schedule,grade};
if(require.main===module) console.log(JSON.stringify(process.argv[2]==='--plan'?schedule:
  grade(JSON.parse(require('node:fs').readFileSync(0))),null,2));
