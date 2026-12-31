const assess = require('../../part5-ai-engineering/dx/trial.cjs');
const stable=require('../../part5-ai-engineering/release/v3-23-npm-results.json').publish.integrity;
function cohort({rows,asOf,version}) {
  if (version !== '3.0.0') throw Error('Separate versions into different cohorts');
  // Participation and follow-up have separate grants. Keep the trial position even after withdrawal.
  const approved = rows.map(row=>row.state==='trial' && row.follow && row.follow.consent!==true
    ? {...row, follow:null} : row);
  const result = assess(approved,asOf);
  const first = rows.filter(r=>r.state==='trial').sort((a,b)=>Date.parse(a.started)-Date.parse(b.started)||a.id-b.id).slice(0,5);
  if (first.some(r=>r.integrity && r.integrity!==stable)) throw Error('Separate candidate trials from the official cohort');
  const unverified=first.filter(r=>r.integrity!==stable).map(r=>r.id);
  return {...result,version,unverified,targets:unverified.length?null:result.targets,positions:first.map(({id,help,seconds,started,retries})=>({
    id,help,seconds:Object.fromEntries(['first','install','network','result','app','adoption'].map(k=>[k,seconds[k]])),
    retries,due:new Date(Date.parse(started)+14*86400000).toISOString()
  }))};
}
module.exports=cohort;
if(require.main===module) console.log(JSON.stringify(cohort(JSON.parse(require('node:fs').readFileSync(0))),null,2));
