const assert = require('node:assert/strict');
const cohort = require('../../sdd/part6-delivery/lab/cohort.cjs');

describe('VD-09 first five', () => {
  const row = id => ({id, integrity:require('../../sdd/part5-ai-engineering/release/v3-23-npm-results.json').publish.integrity,state:'trial', independent:true, consent:true, evidence:'local', started:'2026-01-01T00:00:00Z',
    interruption:'none',retries:0,help:id===2,summary:true,example:true,app:true,adopted:id!==3,
    seconds:{first:2,install:4,network:0,result:7,app:90,adoption:100},follow:null});
  const run = rows => cohort({rows,asOf:'2026-02-01T00:00:00Z',version:'3.0.0'});
  it('retains early failures and excludes help and later substitutes', () => {
    assert.equal(run([]).targets,null);
    const result = run([6,5,2,3,1,4].map(row));
    assert.equal(result.example,4);
    assert.equal(result.adopted,3);
    assert.equal(result.targets,true);
    const mixed=[1,2,3,4,5].map(row);
    mixed[0].integrity='local-candidate';
    assert.throws(()=>run(mixed));
    delete mixed[0].integrity;
    assert.equal(run(mixed).targets,null);
    assert.throws(()=>run([row(1),row(1)]));
  });
});

it('OP-09 excludes unapproved follow-up answers while retaining the original five places', () => {
  const source = require('../../sdd/part5-ai-engineering/release/v3-23-npm-results.json').publish.integrity;
  const rows = Array.from({length:5},(_,i)=>({
    id:i+1, integrity:source, state:'trial', independent:true, consent:true, evidence:'trial',
    started:'2026-01-01T00:00:00Z', interruption:'none', retries:0, help:false,
    summary:true,example:true,app:true,adopted:true,
    seconds:{first:1,install:7,network:1,result:8,app:50,adoption:100},
    follow:{at:'2026-01-15T00:00:00Z',choice:'continued',reason:'sample',task:'new',
      alternative:'other',reviewedEvidence:'local',freeChoice:true,newTask:true,consent:true}
  }));
  const input={rows,version:'3.0.0',asOf:'2026-01-18T00:00:00Z'};
  rows[0].follow.consent=false;
  delete rows[1].follow.consent;
  rows[2].follow.consent='true';
  rows[3].follow=null;
  const before=JSON.stringify(rows);
  const result=cohort(input);
  assert.equal(result.cohort,5);
  assert.equal(result.example,5);
  assert.equal(result.followups,1);
  assert.equal(result.reviewed,1);
  assert.equal(result.choices.continued,1);
  assert.equal(JSON.stringify(rows),before);
  const outcomes=require('../../sdd/part6-delivery/lab/reuse.cjs')(input);
  assert.deepEqual(outcomes.followups.map(r=>r.outcome),['withdrawn','unknown','unknown','unreached','continued']);
  assert.equal(outcomes.verified,1);
  rows[0].follow={consent:false};
  assert.equal(cohort(input).followups,1);
  assert.equal(require('../../sdd/part6-delivery/lab/reuse.cjs')(input).followups[0].outcome,'withdrawn');
});
