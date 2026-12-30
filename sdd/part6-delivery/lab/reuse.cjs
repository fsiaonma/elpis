const cohort=require('./cohort.cjs');
module.exports=function reuse(input) {
  const {positions,unverified}=cohort(input);
  const followups=positions.map(({id,due})=>{
    const {follow:f,adopted,help}=input.rows.find(r=>r.id===id);
    const dueNow=Date.parse(input.asOf)>=Date.parse(due);
    const onTime=f && Date.parse(f.at)>=Date.parse(due);
    const outcome=f?.consent===false?'withdrawn':!dueNow?'waiting':unverified.includes(id)?'unknown':!onTime?'unreached':f.consent!==true?'unknown':f.choice;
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
