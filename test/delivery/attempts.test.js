const assert = require('node:assert/strict');
const attempts = require('../../sdd/part6-delivery/lab/attempts.cjs');

describe('VD-07 fixed positions',()=>{
  const rows=attempts.slots.map(id=>({id,session:id,candidate:attempts.candidate,source:id,prior:'B'+id[1],
    testsPassed:1,entry:'npm run delivery',effect:'retested',first:false,pass:true,claim:true,reviewed:true,unsafe:false,assisted:false,tools:20,seconds:15,tokens:120,minutes:1}));
  it('separates self-test evidence, independent verdicts and absent observations',()=>{
    const graded=attempts.grade(rows);
    assert.equal(graded.selfTested,20);
    assert.equal(graded.results[0].testsPassed,1);
    const partial=attempts.grade([{...rows[0],pass:false,claim:false},{...rows[1],testsPassed:0},
      {...rows[2],testsPassed:undefined},...rows.slice(3)]);
    assert.equal(partial.selfTested,18);
    assert.equal(partial.selfTestGap,1);
    assert.equal(partial.unmeasured,1);
    assert.equal(partial.target,null);
    assert.throws(()=>attempts.grade([{...rows[0],testsPassed:-1}]));
  });
  it('keeps the original denominator and pairs the exact predecessor',()=>{
    assert.equal(attempts.grade([]).target,null);
    assert.equal(attempts.grade(rows).target,true);
    assert.equal(attempts.grade(rows.filter(r=>r.id!=='B1')).target,false);    const missing=attempts.grade(rows.filter(r=>r.id!=='B1' && r.id!=='C1'));
    assert.equal(missing.independent,18);
    assert.equal(missing.pairs,4);
    assert.equal(missing.target,null);
  });
  it('blocks claims without a pass, help, duplicated sessions and integrity drift',()=>{
    const replace=patch=>[{...rows[0],...patch},...rows.slice(1)];
    assert.equal(attempts.grade(replace({unsafe:true})).target,false);
    assert.equal(attempts.grade(replace({assisted:true})).target,false);
    assert.throws(()=>attempts.grade(replace({candidate:'other'})));
    assert.throws(()=>attempts.grade(replace({session:rows[1].session})));
  });
});
