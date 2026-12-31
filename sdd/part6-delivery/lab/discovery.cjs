const assert=require('node:assert/strict');
const {protocol}=require('./baseline.cjs');
const slots=Array.from({length:5},(_,i)=>['brand','guide'].flatMap(group=>
  ['A','B'].map(task=>group+task+(i+1)))).flat();

function grade(rows,launches){
  const historical=!launches && require('node:util').isDeepStrictEqual(rows,require('../sessions/r09.json'));
  const {launched}=require('./audit.cjs');
  const sessions=new Set(),positions=new Map();
  for(const r of rows){
    assert.ok(slots.includes(r.id) && !positions.has(r.id));
    assert.ok(r.session?.trim() && !sessions.has(r.session));
    sessions.add(r.session);
    const pass=r.reviewed===true && r.assisted===false && r.package==='@fsiaonma/elpis' &&
      r.repository==='fsiaonma/elpis' && (historical ? r.version==='3.0.0' && !!r.path?.trim() :
        r.version===launches?.version && launches?.paths?.some(l=>launched(r.path,r.version,l))) && !!r.record?.trim() &&
      r.exit===0 && Number.isInteger(r.tools) && r.tools>=0 && r.tools<=protocol.limits.toolCalls &&
      Number.isFinite(r.seconds) && r.seconds>=0 && r.seconds<=protocol.limits.minutes*60;
    positions.set(r.id,pass);
  }
  const counts=prefix=>slots.filter(slot=>slot.startsWith(prefix) && positions.get(slot)).length;
  const first=Number(positions.get('brandA1')===true)+Number(positions.get('brandB1')===true);
  const group=id=>({A:counts(id+'A'),B:counts(id+'B'),total:counts(id)});
  const brand=group('brand'),guide=group('guide');
  return {first,brand,guide,started:rows.length,missing:slots.filter(id=>!positions.has(id)),
    target:rows.length===20 ? first===2 && brand.total>=8 && guide.total===10 : null};
}
module.exports={slots,grade};
if(require.main===module) console.log(JSON.stringify(grade(JSON.parse(require('node:fs').readFileSync(0))),null,2));
