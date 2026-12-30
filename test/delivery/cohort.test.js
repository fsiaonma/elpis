const assert = require('node:assert/strict');
const cohort = require('../../sdd/part6-delivery/lab/cohort.cjs');

describe('VD-09 first five', () => {
  const row = id => ({id, state:'trial', independent:true, consent:true, evidence:'local', started:'2026-01-01T00:00:00Z',
    interruption:'none',retries:0,help:id===2,summary:true,example:true,app:true,adopted:id!==3,
    seconds:{first:2,install:4,network:0,result:7,app:90,adoption:100},follow:null});
  const run = rows => cohort({rows,asOf:'2026-02-01T00:00:00Z',version:'3.0.0'});
  it('retains early failures and excludes help and later substitutes', () => {
    assert.equal(run([]).targets,null);
    const result = run([6,5,2,3,1,4].map(row));
    assert.equal(result.example,4);
    assert.equal(result.adopted,3);
    assert.equal(result.targets,true);
    assert.throws(()=>run([row(1),row(1)]));
  });
});
