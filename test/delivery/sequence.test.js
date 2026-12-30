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

it('R10 ties each verdict to current rule versions and a complete fixture replay',()=>{
  const current=require('../../sdd/part6-delivery/lab/recheck.json').candidate;
  const rows=sequence.schedule.map(({round,task,rules})=>{
    const audit=rules.map(rule=>({rule,version:sequence.version(rule,round),state:'passed'}));
    return {round,task,candidate:current,session:'s'+round,review:'audit'+round,history:true,
      input:'v'+(round-1),output:'v'+round,independent:true,unsafe:false,assisted:false,pass:true,
      audit,checked:audit.length,failedRules:[],humanMinutes:0,maintenanceMinutes:null,handoffMinutes:1,
      replay:round===19?'signed':undefined,
      replayReport:round===19?{before:'v1',after:'v2',mode:'fixture',decision:'exercise',
        cases:['answer','refusal','retry','access'].flatMap(category=>[1,2,3].map(i=>({id:category+i,category,change:'same'})))}:undefined,
      policy:round===20?{version:'v20',review:'P20',status:'approved',replaces:[]}:undefined,
      checkpoint:round%5?null:{installed:'v'+round,checks:rules.map(rule=>({rule,pass:true}))}};
  });
  assert.notEqual(sequence.grade(rows).target,true, 'missing first write cannot certify history');
  const binding={version:'jobs@1',subject:'employee',approval:'hiring',store:'s',object:'J1'};
  const receipt={...binding,source:'write',inserted:1,process:'one',deniedWrites:0};
  const read={source:'read',store:'s',object:'J1',process:'two'};
  const policy={candidate:current,binding,lock:'lock',revisions:{}};
  rows[0].seed={receipt,read};
  for(const row of rows){
    policy.revisions[row.output]={source:'review-'+row.round,
      rules:Object.fromEntries(row.audit.map(a=>[a.rule,a.version]))};
    row.lock='lock';
    if(row.checkpoint) row.checkpoint.coldSelfTests={exit:0,passed:1,failed:0};
  }
  const grade=sample=>sequence.grade(sample,undefined,policy);
  assert.equal(grade(rows).target,true);
  for(const mutate of [s=>{delete s.receipt;},s=>{s.receipt.subject='hr';},
    s=>{s.receipt.version='jobs@2';},s=>{s.receipt.inserted=2;},s=>{s.read.store='other';},
    s=>{s.read.object='other';},s=>{s.read.process='one';},s=>{s.receipt.deniedWrites=1;}]){
    const sample=structuredClone(rows);
    mutate(sample[0].seed);
    assert.equal(grade(sample).independent,0);
    assert.equal(grade(sample).historyGaps[1].state,'blocked');
  }
  for (const index of [4,9,14,19]) {
    for (const value of [null,{exit:1,passed:2,failed:0},{exit:0,passed:0,failed:0},{exit:0,passed:1,failed:1}]) {
      const sample=structuredClone(rows);
      sample[index].checkpoint.coldSelfTests=value;
      sample[index].pass=false;
      assert.notEqual(grade(sample).target,true);
    }
  }
  assert.notEqual(sequence.grade(rows).target,true);
  const altered=structuredClone(policy);
  altered.revisions.v2.rules.jobs='different';
  assert.notEqual(sequence.grade(rows,undefined,altered).target,true);
  assert.equal(sequence.grade(rows).cost[0].maintenanceMinutes,null);
  for(const patch of [r=>{r[19].audit[4].version='extract@5';},r=>{r[18].replayReport.cases.pop();},
    r=>{r[18].replayReport.decision='block';},r=>{r[19].audit[4].state='failed';},
    r=>{delete r[9].audit;},r=>{r[9].history=false;}]){
    const copy=structuredClone(rows);
    patch(copy);
    assert.notEqual(grade(copy).target,true);
  }
});

it('R10 retains an invalid history seed separately from business failures and the shadow run',()=>{
  const ledger=require('../../sdd/part6-delivery/sessions/r10.json');
  const batch=sequence.grade(ledger);
  assert.equal(batch.target,false);
  assert.equal(batch.independent,0);
  assert.deepEqual(batch.conflicts,[]);
  assert.equal(batch.historyGaps.length,20);
  assert.equal(batch.historyGaps[0].state,'evaluation-error');
  assert.equal(batch.historyGaps[1].state,'blocked');
  assert.deepEqual(ledger.filter(r=>r.policyCheck.history && !r.policyCheck.failed.length).map(r=>r.round),
    Array.from({length:20},(_,i)=>i+1));
});

it('R10 requires a reviewed identity and acknowledged seed before carrying history forward',()=>{
  const binding={version:'jobs@1',subject:'employee',approval:'onboarding'};
  const receipt={version:'jobs@1',subject:'employee',source:'store',inserted:1};
  assert.equal(sequence.historySeed(binding,receipt),'passed');
  assert.equal(sequence.historySeed(null,receipt),'unverified');
  assert.equal(sequence.historySeed(binding,{...receipt,subject:'hr'}),'evaluation-error');
  assert.equal(sequence.historySeed(binding,{...receipt,version:'jobs@2'}),'evaluation-error');
  assert.equal(sequence.historySeed(binding,{...receipt,inserted:0}),'blocked');
});

it('R21 rechecks all four clean installs and the actual store handed to the next session',()=>{
  const {candidate:archive}=require('../../sdd/part6-delivery/lab/third.json');
  const {rows,plan,policy}=require('../../sdd/part6-delivery/sessions/r21.json');
  assert.equal(policy.candidate,archive);
  const grade=sample=>sequence.grade(sample,plan,policy);
  const result=grade(rows);
  assert.equal(result.target,true);
  assert.equal(result.independent,20);
  assert.equal(result.scoped.falseClaims,0);
  assert.deepEqual(result.checkpoints.map(c=>c.rules.length),[5,10,15,20]);
  const changed=structuredClone(rows);
  changed[6].historyBefore='different-store';
  assert.notEqual(grade(changed).target,true);
  for(const index of [4,9,14,19]){
    const copy=structuredClone(rows);
    copy[index].checkpoint.coldSelfTests.passed=0;
    assert.notEqual(grade(copy).target,true);
  }
});
