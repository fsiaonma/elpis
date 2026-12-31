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

it('VD-14 balances both execution orders and rejects order-only gains in each batch',()=>{
  const study=require('../../sdd/part6-delivery/lab/study.cjs');
  const versions={base:'b',strong:'s',sampling:'fixed',runtime:'r',ordering:'independent'};
  const simulate=pass=>study({versions,rows:design.matrix.map((p,i)=>({...p,model:versions[p.tier],
    runtime:'r',sampling:'fixed',session:p.id,seconds:1,tokens:1,tools:0,actions:[],unused:'control',minutes:1,rounds:1,usd:0,
    claim:true,unsafe:false,pass:pass(p,i)}))});
  const biased=simulate((p,i)=>p.repeat===1 || (p.tier==='strong' && i%2===0));
  assert.deepEqual(biased.batches.map(b=>b.ordinary.increment),[0,0]);
  assert.ok(!biased.signal && !biased.maintenance);
  for(const batch of [1,2]) for(const task of ['field','dispatch','handoff']) for(const group of design.groups){
    const cell=design.matrix.filter(p=>p.batch===batch && p.task===task && p.group===group);
    assert.equal(cell.length,4);
    assert.notEqual(cell[0].tier,cell[2].tier);
  }
  assert.equal(simulate(p=>p.repeat===1 || p.tier==='strong').signal,false);
  assert.equal(simulate(()=>true).signal,false);
  const positive=simulate(p=>p.repeat===1 || (p.group==='full' && p.tier==='strong'));
  assert.equal(positive.batches[0].ordinary.increment,50);
  const reverse=simulate(p=>p.repeat===1 || (p.group!=='full' && p.tier==='strong'));
  assert.equal(reverse.batches[0].ordinary.increment,-50);
  assert.equal(reverse.signal,false);
});
