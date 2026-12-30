const assert=require('node:assert/strict');
const {validate,groups,stats}=require('./design.cjs');
function batchReport(rows) {
  const table={};
  const select=(tier,group)=>rows.filter(r=>r.tier===tier && r.group===group);
  for(const tier of ['base','strong']) {
    table[tier]=Object.fromEntries(groups.map(group=>[group,stats(select(tier,group))]));
  }
  const paired=select('base','ordinary').map(({task,repeat})=>{
    const result={task,repeat};
    for(const tier of ['base','strong']) {
      result[tier]=Object.fromEntries(groups.map(group=>[group,
        select(tier,group).find(r=>r.task===task && r.repeat===repeat).pass]));
    }
    return result;
  });
  function compare(reference,subset=paired) {
    const diff=tier=>subset.reduce((n,p)=>n+Number(p[tier].full)-Number(p[tier][reference]),0);
    const base=diff('base'),strong=diff('strong');
    return {base:100*base/subset.length,strong:100*strong/subset.length,increment:100*(strong-base)/subset.length};
  }
  const sensitivity=[...new Set(paired.map(p=>p.task))].map(omit=>{
    const subset=paired.filter(p=>p.task!==omit);
    return {omit,ordinary:compare('ordinary',subset),core:compare('core',subset)};
  });
  const text=v=>typeof v==='string' && v.trim();
  function usageFor(tier){
    const full=select(tier,'full');
    const documented=full.filter(r=>Array.isArray(r.actions) && r.actions.length<=r.tools &&
      (r.actions.length ? r.actions.every(a=>a && [a.entry,a.feedback,a.change,a.review].every(text)) : text(r.unused)));
    const used=documented.filter(r=>r.actions.length>0);
    return {used:used.length,unmeasured:full.length-documented.length,unused:documented.length-used.length,
      cases:used.map(r=>r.id)};
  }
  const usage={base:usageFor('base'),strong:usageFor('strong')};
  const ordinary=compare('ordinary'),core=compare('core');
  const tiers=Object.values(table);
  const unsafe=tiers.some(t=>t.full.unsafe);
  const unknown=Object.values(usage).some(u=>u.unmeasured) || tiers.some(t=>[t.full,t.ordinary].some(s=>s.rate===null || s.minutesPerPass===null));
  const worse=tiers.some(t=>t.full.rate>t.ordinary.rate || t.full.minutesPerPass>t.ordinary.minutesPerPass);
  const positive=unsafe ? false : unknown ? null : !worse && ordinary.strong>0 && ordinary.increment>0;
  return {table,paired,usage,sensitivity,ordinary,core,positive,unsafe};
}
module.exports=function study({rows,versions}) {
  validate(rows,versions);
  assert.ok(versions.sampling?.trim() && rows.every(r=>r.sampling===versions.sampling));
  const batches=[1,2].map(n=>batchReport(rows.filter(r=>r.batch===n)));
  const signal=batches.some(b=>b.unsafe) ? false : !versions.ordering?.trim() ||
    batches.some(b=>b.positive===null) ? null : batches.every(b=>b.positive);
  const increments=batches.map(b=>b.ordinary.increment);
  const used=batches.every(b=>Object.values(b.usage).every(u=>u.used>0));
  const maintenance=signal===false?false:signal===null || !used?null:
    batches.every(b=>b.core.strong>0 && b.core.increment>0);
  return {batches,signal,maintenance,
    observedRange:[Math.min(...increments),Math.max(...increments)],positionsPerGroup:6,
    limitation:'Three tasks repeated twice per cell. Directional evidence only.'};
};
if(require.main===module) console.log(JSON.stringify(module.exports(JSON.parse(require('node:fs').readFileSync(0))),null,2));
