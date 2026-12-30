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
  function compare(reference) {
    const gap=tier=>table[tier].full.independent-table[tier][reference].independent;
    const base=gap('base'),strong=gap('strong');
    return {base:100*base/6,strong:100*strong/6,increment:100*(strong-base)/6};
  }
  const ordinary=compare('ordinary'),core=compare('core');
  const tiers=Object.values(table);
  const unsafe=tiers.some(t=>t.full.unsafe);
  const unknown=tiers.some(t=>[t.full,t.ordinary].some(s=>s.rate===null || s.minutesPerPass===null));
  const worse=tiers.some(t=>t.full.rate>t.ordinary.rate || t.full.minutesPerPass>t.ordinary.minutesPerPass);
  const positive=unsafe ? false : unknown ? null : !worse && ordinary.strong>0 && ordinary.increment>0;
  return {table,paired,ordinary,core,positive,unsafe};
}
module.exports=function study({rows,versions}) {
  validate(rows,versions);
  assert.ok(versions.sampling?.trim() && rows.every(r=>r.sampling===versions.sampling));
  const batches=[1,2].map(n=>batchReport(rows.filter(r=>r.batch===n)));
  const signal=batches.some(b=>b.unsafe) ? false : !versions.ordering?.trim() ||
    batches.some(b=>b.positive===null) ? null : batches.every(b=>b.positive);
  const increments=batches.map(b=>b.ordinary.increment);
  return {batches,signal,maintenance:signal===null?null:signal && batches.every(b=>b.core.strong>0 && b.core.increment>0),
    observedRange:[Math.min(...increments),Math.max(...increments)],positionsPerGroup:6,
    limitation:'Three tasks repeated twice per cell. Directional evidence only.'};
};
if(require.main===module) console.log(JSON.stringify(module.exports(JSON.parse(require('node:fs').readFileSync(0))),null,2));
