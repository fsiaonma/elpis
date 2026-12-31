const assert = require('node:assert/strict');
const attempts = require('./attempts.cjs');
const gates = {
  G1:[1,2,'02A',3,'03A',4,5,6,7,18,19,20],
  G2:[8,9,10],
  G3:['03A',11,12,13,14,15,21,22]
};
// Recompute only for the requested archive. The previous calibration remains reproducible.
const previous=require('./recheck.json').candidate;
const current=require('./third.json').candidate;
const graders = new Map([
  [2, require('./discovery.cjs').grade],
  [7, attempts.grade],
  [12, require('./sequence.cjs').grade],
  [13, require('./handoff.cjs')]
]);
function recompute(id, records, archive) {
  const matches = records.filter(r=>r?.id===id);
  if (matches.length!==1) return false;
  const [record] = matches;
  if (record.candidate!==archive || record.kind!=='independent' ||
      typeof record.source!=='string' || !record.source.trim() || !Array.isArray(record.rows)) return false;
  try {
    if (record.rows.some(r=>r.candidate!==record.candidate)) return false;
    if (id===2) return !!record.launches && graders.get(2)(record.rows,record.launches).target===true;
    if (id===7 && archive!==attempts.candidate) return attempts.recheck(record).target===true;
    if (id!==13 && !record.plan) return false;
    return graders.get(id)(record.rows,record.plan,record.policy).target===true;
  } catch {
    // Malformed, duplicate or mixed-version rows cannot substantiate a claim.
    return false;
  }
}

module.exports = function decision(board, records=[], {archive=current,audit}={}) {
  assert.ok([current,previous,attempts.candidate].includes(archive));
  const preflight=archive===current?require('./study.cjs').preflight():undefined;
  const rows = new Map();
  for (const match of board.matchAll(/^\| VD-(\d\d[A-Z]?) \| .*? \| (未开始|进行中|待验|通过|未通过) \|$/gm)) {
    const id = /^\d+$/.test(match[1]) ? Number(match[1]) : match[1];
    assert.ok(!rows.has(id) && (id>=1 && id<=22 || id==='02A' || id==='03A'));
    rows.set(id,match[2]);
  }
  const subtasks = [...rows.keys()].filter(id=>typeof id==='string').length;
  const mainTasks = rows.size-subtasks;
  assert.equal(mainTasks,22);
  assert.equal(subtasks,2);
  const checked=audit && require('./audit.cjs').audit(audit);
  const goals = {};
  for (const [name,ids] of Object.entries(gates)) {
    const declared = ids.filter(id=>rows.get(id)==='通过');
    const failed = ids.filter(id=>rows.get(id)==='未通过');
    const recomputed = declared.filter(id=>checked?.valid!==false && graders.has(id) && recompute(id,records,archive));
    const manualReview = declared.filter(id=>!graders.has(id) &&
      !(preflight?.eligible===false && (id===14 || id===15)));
    const pending = ids.filter(id=>!failed.includes(id) && !recomputed.includes(id) && !manualReview.includes(id));
    goals[name] = {declared,recomputed,manualReview,failed,pending};
  }
  // AC-08 measures attention separately from adoption. Never infer a product
  // decision from checkboxes, even on a fully green board.
  return {archive,preflight,audit:checked,reviewed:mainTasks-1,subtasks,attention:{id:16,status:rows.get(16)},goals};
};
if (require.main===module) {
  const board=require('node:fs').readFileSync(__dirname+'/../tasks.md','utf8');
  const sequence=require('../sessions/r21.json');
  const delivery=require('../sessions/r22.json');
  const {review,strict,natural,handoff,contribution,target}=attempts.recheck(delivery);
  const report=module.exports(board,[sequence,delivery]);
  report.delivery={verified:review.valid,strict:strict.target,natural,handoff,contribution,target};
  console.log(JSON.stringify(report,null,2));
}
