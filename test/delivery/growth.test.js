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
  const event={kind:'case',authors:['a'],revision:'r1',passed:true,project:'project',person:'a',utc,reviewed:true,publicConsent:true};
  const events=[event,event,{...event,kind:'rerun'}];
  assert.equal(run(events).counts.case,1);
  assert.notEqual(run(events).external,true);
  assert.equal(run([...events,{...event,person:'b',kind:'rerun'}]).external,true);
  const coauthors=[event,{...event,person:'b',authors:['a','b']}];
  const replay={...event,kind:'rerun',person:'b'};
  assert.notEqual(run([...coauthors,replay]).external,true);
  assert.equal(run([...coauthors,replay]).counts.rerun,0);
  assert.equal(run([...coauthors,{...replay,person:'third'}]).external,true);
  for(const patch of [{passed:false},{revision:'r2'}])
    assert.notEqual(run([event,{...replay,...patch}]).external,true);
  assert.equal(run([{...event,authors:undefined},replay]).external,null);
  assert.throws(()=>run([], [{utc,stars:636}]));
  assert.throws(()=>run([], [{utc:'2027-01-28T12:00:00Z',stars:999}]));
});

it('OP-09 trims anonymized IDs before checking authorship and counting independent reruns', () => {
  const published = {kind:'case', project:'rehearsal', revision:'source', person:'author',
    authors:['author','coauthor '], utc:'2026-12-30T08:05:19Z', reviewed:true, publicConsent:true};
  const rerun = person => ({...published,kind:'rerun',person,passed:true});
  const original = JSON.stringify(published);
  const own = growth({events:[published,rerun(' author'),rerun('coauthor')]});
  assert.equal(own.counts.rerun,0);
  assert.notEqual(own.external,true);
  const other = {...published,project:'rehearsal ',person:'editor',authors:['editor','new-author']};
  const result = growth({events:[published,other,rerun('new-author'),rerun('guest'),rerun(' guest ')]});
  assert.equal(result.counts.case,1);
  assert.equal(result.counts.rerun,1);
  assert.equal(result.external,true);
  assert.equal(JSON.stringify(published),original);
});
