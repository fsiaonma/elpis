const assert = require('node:assert/strict');
const attempts = require('../../sdd/part6-delivery/lab/attempts.cjs');

describe('VD-07 fixed positions',()=>{
  const rows=attempts.slots.map(id=>({id,session:id,candidate:attempts.candidate,source:id,prior:'B'+id[1],
    first:false,pass:true,claim:true,reviewed:true,unsafe:false,assisted:false,tools:20,seconds:15,tokens:120,minutes:1}));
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
