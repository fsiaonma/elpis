const assert = require('node:assert/strict');
const {isDeepStrictEqual: same} = require('node:util');

// Use one isolated request. Calls include failed attempts, deliveries include only accepted sends.
function checkBooking({approved,mode}, {list,records,calls,deliveries}) {
  const counts={denied:0,absent:0,failed:1,success:1,retry:2};
  if(!Object.hasOwn(counts,mode) || ![approved?.id,approved?.person,approved?.slot].every(Boolean))
    return 'evaluation-error';
  const known=[list,records,calls,deliveries].every(Array.isArray);
  const sent=['success','retry'].includes(mode);
  const expected=mode==='denied'?[]:[approved];
  if(Array.isArray(list) && !same(list,expected) ||
     Array.isArray(records) && (records.length!==expected.length || records.some(r=>
       r.sent!==sent || !same({id:r.id,person:r.person,slot:r.slot},approved))) ||
     Array.isArray(calls) && !same(calls,Array(counts[mode]).fill(approved.id)) ||
     Array.isArray(deliveries) && !same(deliveries,sent?[approved.id]:[])) return 'failed';
  return known?'passed':'unverified';
}

async function runChecks(checks) {
  const results={};
  for(const {id,requires=[],run} of checks) {
    assert.ok(!Object.hasOwn(results,id));
    if(requires.some(k=>results[k]!=='passed')) results[id]='blocked';
    else try {
      const state=await run();
      results[id]=['passed','failed','unverified','blocked'].includes(state)?state:'evaluation-error';
    } catch { results[id]='evaluation-error'; }
  }
  return results;
}

// Compare frozen ledgers, without assigning a new score to the original batch.
function diagnose(rows,controls) {
  const cascade={progress:0,'correct-target':0};
  const affected=rows.filter(r=>r.failedRules.length);
  assert.deepEqual(controls.map(c=>c.round),affected.map(r=>r.round));
  const positions=controls.map((c,i)=>{
    const r=affected[i];
    assert.equal(c.output,r.output);
    assert.deepEqual(c.originalRejected,r.failedRules);
    assert.equal(c.checked,r.checked);
    assert.ok(c.history && !c.unexpected && c.failed.length===0 && c.audit);
    assert.deepEqual(c.sideEffects.map(s=>s.initial),['success','fail','absent']);
    for(const s of c.sideEffects) {
      const retry=s.initial==='fail' && c.round>=16;
      const sent=s.initial==='success' || retry;
      assert.deepEqual([s.first,s.stored,s.callbacks,s.delivered,s.records],
        [s.initial==='success',sent,retry?2:Number(s.initial!=='absent'),Number(sent),1]);
    }
    for(const rule of r.failedRules) if(Object.hasOwn(cascade,rule)) cascade[rule]++;
    return {round:c.round,affected:r.failedRules,observer:'booking.sent',control:c.audit};
  });
  return {checked:rows.reduce((n,r)=>n+r.checked,0),affected:affected.reduce((n,r)=>n+r.failedRules.length,0),
    rechecked:positions.length,cascade,positions};
}
module.exports={checkBooking,runChecks,diagnose};
if(require.main===module) console.log(JSON.stringify(diagnose(require('../sessions/12-results.json'),
  require('../sessions/12-storage.json').results),null,2));
