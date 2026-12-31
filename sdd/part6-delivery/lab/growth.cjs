const assert = require('node:assert/strict');
const {protocol:{start}}=require('./baseline.cjs');
const day=86400000;
const kinds=['reproduction','project','reuse','case','rerun','contribution'];
module.exports=function growth({snapshots=[],events=null}={}) {
  const timeline=[0,30,60,90].map(days=>({day:days,
    date:new Date(Date.parse(start.utc)+days*day).toISOString().slice(0,10),stars:null,net:null}));
  for(const point of [start,...snapshots]) {
    const t=Date.parse(point.utc);
    assert.ok(Number.isFinite(t) && t<=Date.now() && point.source===start.source);
    const slot=timeline.find(s=>s.date===new Date(t).toISOString().slice(0,10));
    assert.ok(slot && slot.stars===null && Number.isSafeInteger(point.stars) && point.stars>=0);
    slot.stars=point.stars;
    slot.net=point.stars-start.stars;
    slot.utc=point.utc;
  }
  // Use the same anonymized IDs for author checks and deduplication. Keep the review inputs intact.
  const identifier=value=>typeof value==='string'?value.trim():value;
  const records=(events??[]).filter(r=>r.reviewed===true).map(r=>({
    ...r, person:identifier(r.person), project:identifier(r.project),
    authors:Array.isArray(r.authors)?r.authors.map(identifier):r.authors
  }));
  for(const r of records) {
    const t=Date.parse(r.utc);
    assert.ok(kinds.includes(r.kind) && r.person?.trim() && r.project?.trim() && t>=Date.parse(start.utc) &&
      t<=Date.now() && t<Date.parse(timeline.at(-1).date)+day);
  }
  const named=s=>typeof s==='string' && !!s.trim();
  const cases=records.filter(r=>r.kind==='case');
  const known=r=>r.publicConsent===true && named(r.revision) && Array.isArray(r.authors)
    && r.authors.includes(r.person) && r.authors.every(named);
  const incomplete=cases.some(r=>!known(r));
  const reruns=records.filter(r=>r.kind==='rerun' && r.passed===true && named(r.revision)).filter(r=>{
    const sources=cases.filter(c=>c.project===r.project);
    return sources.some(c=>c.revision===r.revision && Date.parse(c.utc)<=Date.parse(r.utc))
      && sources.every(c=>known(c)
      && !c.authors.includes(r.person) && c.person!==r.person);
  });
  const approved=records.filter(r=>r.kind==='case'?known(r):r.kind!=='rerun').concat(reruns);
  const counts=Object.fromEntries(kinds.map(kind=>[kind,events===null?null:new Set(approved
    .filter(r=>r.kind===kind).map(r=>['case','project'].includes(kind)?r.project:r.person)).size]));
  const replicated=reruns.length>0;
  const complete=timeline.every(s=>s.stars!==null);
  return {source:start.source,timeline,counts,external:replicated?true:!complete||incomplete||events===null?null:false};
};
if(require.main===module) console.log(JSON.stringify(module.exports(process.argv[2]?
  JSON.parse(require('node:fs').readFileSync(process.argv[2])):{}),null,2));
