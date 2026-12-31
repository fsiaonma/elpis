const assert=require('node:assert/strict');
const {candidate}=require('./attempts.cjs');
const tasks=['jobs','department','role','upload','extract','match','answer','recommend','redact-contact','sort',
  'slots','approve','reserve','notify','deduplicate','recover','progress','correct-target','switch-model','new-department-policy'];
const schedule=tasks.map((task,i)=>({round:i+1,task,
  rules:tasks.slice(0,i+1)}));
const current=require('./recheck.json').candidate;
// Reviewed business changes. A deployment hash alone cannot retire a rule.
const amendments={jobs:[2,3,20],department:[3],extract:[9],match:[9],answer:[9,19],
  recommend:[9,10],reserve:[14,15,16],notify:[15,16],progress:[18]};
function version(rule,round) {
  const changes=(amendments[rule]??[]).filter(n=>n<=round);
  return rule+'@'+(changes.at(-1)??tasks.indexOf(rule)+1);
}
function replayValid(report) {
  return report?.before==='v1' && report.after==='v2' && report.mode==='fixture' &&
    report.decision==='exercise' && report.cases?.length===12 &&
    new Set(report.cases.map(c=>c.id)).size===12 &&
    ['answer','access','refusal','retry'].every(k=>report.cases.filter(c=>c.category===k &&
      c.id && c.change==='same').length===3);
}
function historySeed(binding,receipt) {
  if (![binding?.version,binding?.subject,binding?.approval,receipt?.source]
    .every(v=>typeof v==='string' && v.trim())) return 'unverified';
  if (binding.version!==receipt.version || binding.subject!==receipt.subject) return 'evaluation-error';
  return receipt.inserted===1?'passed':'blocked';
}
const text=v=>typeof v==='string' && v.trim().length>0;

// The reviewer supplies the binding separately. Never infer it from the recorded actor.
function firstWrite(binding, seed) {
  const {receipt,read}=seed??{};
  const state=historySeed(binding,receipt);
  if(state!=='passed') return state;
  if (![binding.store,binding.object,receipt.process,read?.process,read?.source].every(text))
    return 'unverified';
  if(receipt.deniedWrites!==0 || read.process===receipt.process ||
    ![receipt,read].every(r=>r.store===binding.store && r.object===binding.object)) return 'failed';
  return 'passed';
}

function grade(rows,plan,policy) {
  const batch=rows[0]?.candidate;
  if(rows.length) assert.ok([candidate,current].includes(batch) || text(batch) && batch===policy?.candidate);
  const strict=rows.length>0 && (batch!==candidate || !!policy);
  const handoff=batch===require('./third.json').candidate;
  if (policy) assert.equal(batch,policy.candidate);
  const scoped=plan && require('./evidence.cjs').audit(rows,plan);
  const conflicts=[];
  const historyGaps=[];
  const seedState=strict ? firstWrite(policy?.binding,rows[0].seed):'passed';
  const canTransfer=seedState==='passed';
  assert.ok(rows.length<=20);
  const sessions=new Set(),checkpoints=[],cost=[];
  let independent=0,missing=false,unsafe=false;
  rows.forEach((r,i)=>{
    const {round,task}=schedule[i];
    let rules=schedule[i].rules;
    assert.equal(r.round,round);
    assert.equal(r.task,task);
    assert.equal(r.candidate,batch);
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
      if (strict && r[key]===null) { cost[block][key]=null; continue; }
      assert.ok(Number.isFinite(r[key]) && r[key]>=0);
      if (cost[block][key]!==null) cost[block][key]+=r[key];
    }
    const failed=r.failedRules;
    const broken=handoff && (!text(r.historyStore) ||
      r.historyBefore!==(i ? rows[i-1].historyStore : null));
    if (broken || r.history===false || strict && (r.history!==true || !canTransfer)) {
      const state=!canTransfer ? (i?'blocked':seedState):'unverified';
      historyGaps.push({round,state:!policy && r.historyState || state});
    }
    const review=policy?.revisions?.[r.output];
    // Version changes are adjudicated from the delivered revision, not from schedule position.
    const stale=strict && (broken || !canTransfer || r.history!==true || !text(policy?.lock) || r.lock!==policy.lock ||
      !text(review?.source) || Object.keys(review.rules??{}).length!==rules.length ||
      !Array.isArray(r.audit) || r.audit.length!==rules.length ||
      !rules.every(rule=>text(review.rules[rule]) && r.audit.some(c=>c.rule===rule &&
        c.version===review.rules[rule] && c.state==='passed')) ||
      round===19 && !replayValid(r.replayReport));
    const mismatch=stale || failed!==undefined && (!Array.isArray(failed) || failed.length>0) ||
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
      if (strict) {
        const cold=c?.coldSelfTests;
        valid=valid && cold?.exit===0 && Number.isSafeInteger(cold.passed) && cold.passed>0 && cold.failed===0;
      }
      if (valid && mismatch && (r.pass || failed?.length)) conflicts.push(round);
      valid=valid && !mismatch;
      checkpoints.push({round,valid,rules:[...rules]});
    }
    if(r.pass && (mismatch || strict && !valid) && !conflicts.includes(round)) conflicts.push(round);
    if(valid && !mismatch && r.independent && !r.assisted && r.pass && !r.unsafe) independent++;
  });
  return {seedState,canTransfer,started:rows.length,independent,checkpoints,cost,conflicts,historyGaps,scoped,
    target:unsafe || conflicts.length?false:missing || rows.length<20?null:independent>=16 && checkpoints.every(c=>c.valid) && !historyGaps.length};
}
module.exports={candidate,schedule,version,historySeed,firstWrite,grade};
if(require.main===module) console.log(JSON.stringify(process.argv[2]==='--plan'?schedule:
  grade(JSON.parse(require('node:fs').readFileSync(0))),null,2));
