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
  const records=(events??[]).filter(r=>r.reviewed===true);
  for(const r of records) {
    const t=Date.parse(r.utc);
    assert.ok(kinds.includes(r.kind) && r.person?.trim() && r.project?.trim() && t>=Date.parse(start.utc) &&
      t<=Date.now() && t<Date.parse(timeline.at(-1).date)+day);
  }
  const approved=records.filter(r=>r.kind!=='case' || r.publicConsent===true);
  const counts=Object.fromEntries(kinds.map(kind=>[kind,events===null?null:new Set(approved
    .filter(r=>r.kind===kind).map(r=>['case','project'].includes(kind)?r.project:r.person)).size]));
  const replicated=approved.some(r=>r.kind==='case' && approved.some(other=>other.kind==='rerun'
    && other.project===r.project && other.person!==r.person && Date.parse(other.utc)>=Date.parse(r.utc)));
  const complete=timeline.every(s=>s.stars!==null);
  return {source:start.source,timeline,counts,external:replicated?true:!complete||events===null?null:false};
};
if(require.main===module) console.log(JSON.stringify(module.exports(process.argv[2]?
  JSON.parse(require('node:fs').readFileSync(process.argv[2])):{}),null,2));
