const cohort=require('./cohort.cjs');
function followupOutcome(follow, asOf, due, unverified) {
  if (follow?.consent===false) return 'withdrawn';
  if (Date.parse(asOf)<Date.parse(due)) return 'waiting';
  if (unverified || (follow && follow.consent!==true)) return 'unknown';
  if (!follow || Date.parse(follow.at)<Date.parse(due)) return 'unreached';
  return follow.choice;
}
module.exports=function reuse(input) {
  const {positions,unverified}=cohort(input);
  const followups=positions.map(({id,due})=>{
    const {follow:f,adopted,help}=input.rows.find(r=>r.id===id);
    const outcome=followupOutcome(f,input.asOf,due,unverified.includes(id));
    const verified=outcome==='continued' && !help && adopted && f.freeChoice===true && f.newTask===true &&
      [f.task,f.alternative,f.reason,f.reviewedEvidence].every(s=>typeof s==='string'&&s.trim());
    return {id,due,outcome,verified:!!verified};
  });
  const verified=followups.filter(r=>r.verified).length;
  const incomplete=followups.some(r=>['unknown','waiting','withdrawn','unreached'].includes(r.outcome));
  return {followups,verified,target:positions.length<5 || followups.some(r=>r.outcome==='waiting')
    ? null : verified>0 ? true:incomplete ? null:false};
};
if(require.main===module) console.log(JSON.stringify(module.exports(JSON.parse(require('node:fs').readFileSync(0))),null,2));
