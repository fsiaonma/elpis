const assert = require('node:assert/strict');
const sequence = require('../../sdd/part6-delivery/lab/sequence.cjs');

it('VD-12 preserves lineage and historical rules through 20 sessions',()=>{
  const rows=sequence.schedule.map(({round,task,rules})=>({round,task,candidate:sequence.candidate,
    session:'s'+round,input:'v'+(round-1),output:'v'+round,assisted:false,review:'approved',
    independent:true,pass:round>4,unsafe:false,humanMinutes:2,maintenanceMinutes:1,handoffMinutes:0.5,
    replay:round===19?'receipt':undefined,policy:round===20?{version:'v20',review:'approved',status:'approved',replaces:[]}:undefined,
    checkpoint:round%5?null:{installed:'v'+round,checks:rules.map(rule=>({rule,pass:true}))}}));
  const run=patch=>sequence.grade(rows.map(r=>r.round===20?{...r,...patch}:r));
  assert.equal(run({}).target,true);
  assert.ok(rows.at(-1).checkpoint.checks.some(c=>c.rule==='department'));
  assert.equal(run({policy:'approved'}).target,null);
  const checkpoint=structuredClone(rows.at(-1).checkpoint);
  checkpoint.checks=checkpoint.checks.filter(c=>c.rule!=='department');
  assert.equal(run({checkpoint}).target,null);
  const policy={...rows.at(-1).policy,replaces:['department']};
  assert.equal(run({policy,checkpoint}).target,true);
  assert.equal(run({policy:{...policy,status:'pending'},checkpoint}).target,null);
  assert.equal(run({policy:{...policy,version:'v15'},checkpoint}).target,null);
  assert.equal(run({policy:{...policy,replaces:['upload']},checkpoint}).target,null);
  const noNew=structuredClone(checkpoint);
  noNew.checks.pop();
  assert.equal(run({policy,checkpoint:noNew}).target,null);
  assert.equal(run({assisted:true}).target,false);
  assert.equal(run({checkpoint:null}).target,null);
  assert.throws(()=>run({input:'v0'}));
  assert.throws(()=>run({session:'s1'}));
  const c=structuredClone(rows.at(-1).checkpoint);
  c.checks[0].pass=false;
  assert.equal(run({checkpoint:c}).target,false);
  c.checks.shift();
  assert.equal(run({checkpoint:c}).target,null);
  assert.equal(sequence.grade(rows.slice(0,5)).target,null);
});
