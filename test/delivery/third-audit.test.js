const assert=require('node:assert/strict');
const lab='../../sdd/part6-delivery/lab/';
const {assess}=require(lab+'audit.cjs');
const decision=require(lab+'decision.cjs');
const board=require('node:fs').readFileSync('sdd/part6-delivery/tasks.md','utf8');
const trial={
  session:'trial',version:'v1',statement:'answer',events:'events',claims:['read'],usage:'repair',
  path:'node app',history:true
};
const proof={
  session:'trial',version:'v1',
  answer:{source:'answer',claims:['read'],scope:'authorized'},
  trace:{source:'events',actor:'assistant',complete:true,command:'npm test',output:'missing guard',at:1,
    action:{kind:'repair',at:2,diff:'patch',review:'independent',before:false,after:true}},
  launch:{command:'node app',version:'v1',source:'tar',exit:0,match:true},
  seed:{binding:{subject:'employee',version:'v1',object:'job',store:'db',approval:'review'},
    receipt:{process:'1',subject:'employee',version:'v1',object:'job',store:'db',inserted:1,deniedWrites:0,source:'db'},
    read:{process:'2',source:'read',object:'job',store:'db'}},
  revision:{source:'change review',version:'v1'},
  cold:{exit:0,passed:2,failed:0}
};

it('R14 rejects eight independent evidence substitutions in both reports',()=>{
  const report=p=>decision(board,[],{audit:{rows:[trial],proofs:[p]}}).audit;
  assert.equal(report(proof).valid,true);
  for(const change of [
    p=>{delete p.seed.receipt;},p=>{p.cold.exit=1;},p=>{delete p.revision.source;},
    p=>{p.launch.command='missing';},p=>{delete p.trace;},p=>{p.trace.actor='reviewer';},
    p=>{p.answer.claims.push('cross-identity');},p=>{p.trace.complete=false;}
  ]){
    const p=structuredClone(proof);
    change(p);
    assert.equal(assess(trial,p).valid,false);
    assert.equal(report(p).valid,false);
  }
  assert.equal(report({...proof,session:'other'}).valid,false);
  assert.equal(assess({...trial,usage:'unused'},{...proof,trace:{...proof.trace,complete:false}}).valid,false);
});

it('R14 keeps all eight positive controls and does not promote changed R11 observations',()=>{
  const {grade,rules}=require(lab+'attempts.cjs');
  const input=require(lab+'../sessions/r11.json');
  for (const k of ['entry','events','statement','effect','claims']){
    const rows=structuredClone(input.rows);
    rows[0][k]=k==='claims'?[]:'some text';
    assert.notEqual(grade(rows,rules(input.versions)).target,true);
  }
});
