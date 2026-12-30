const assert = require('node:assert/strict');
const design = require('../../sdd/part6-delivery/lab/design.cjs');

describe('VD-14 frozen two-batch matrix', () => {
  const rows=design.matrix.map(p=>({...p,model:p.tier+'-v1',runtime:'fixed',session:p.id,seconds:10,
    tokens:500,tools:1,usd:0,minutes:1,rounds:1,claim:true,pass:true,unsafe:false}));
  const check = data=>design.validate(data,{base:'base-v1',strong:'strong-v1',runtime:'fixed'});
  it('rejects missing, duplicate and reordered positions, drift and overrun', () => {
    assert.equal(check(rows).length,96);
    for(const bad of [rows.slice(1),[rows[1],...rows.slice(1)],rows.slice().reverse(),
      ...[{seconds:1801},{tokens:1e9},{model:'other'},{usd:1},{minutes:null},{claim:null}].map(p=>[{...rows[0],...p},...rows.slice(1)])]) assert.throws(()=>check(bad));
  });
  it('counts false success, protects denominator zero and missing cost', () => {
    const input=rows.map(r=>({...r,pass:false}));
    assert.equal(design.stats(input).rate,1);
    assert.equal(design.stats(input).minutesPerPass,null);
    assert.equal(design.stats([{...rows[0],minutes:null}]).minutesPerPass,null);
  });
});
