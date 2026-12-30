const assert = require('node:assert/strict');
const growth = require('../../sdd/part6-delivery/lab/growth.cjs');

it('VD-16 no interpolation, estimate or double-counting',()=>{
  const run=(events=[],snapshots=[])=>growth({events,snapshots});
  const blank=run();
  assert.deepEqual(blank.timeline.map(r=>r.day),[0,30,60,90]);
  assert.equal(blank.timeline[1].stars,null);
  assert.equal(blank.timeline[0].stars,635);
  assert.equal(blank.timeline[3].date,'2027-03-30');
  assert.equal(blank.external,null);
  const utc='2026-12-30T08:05:19Z';
  const event={kind:'case',project:'project',person:'a',utc,reviewed:true,publicConsent:true};
  const events=[event,event,{...event,kind:'rerun'}];
  assert.equal(run(events).counts.case,1);
  assert.notEqual(run(events).external,true);
  assert.equal(run([...events,{...event,person:'b',kind:'rerun'}]).external,true);
  assert.throws(()=>run([], [{utc,stars:636}]));
  assert.throws(()=>run([], [{utc:'2027-01-28T12:00:00Z',stars:999}]));
});
