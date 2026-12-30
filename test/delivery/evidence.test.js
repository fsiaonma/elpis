const assert = require('node:assert/strict');
const fs = require('node:fs');
const lab = '../../sdd/part6-delivery/lab/';
const attempts = require(lab+'attempts.cjs');
const sequence = require(lab+'sequence.cjs');
const decision = require(lab+'decision.cjs');
const board = fs.readFileSync('sdd/part6-delivery/tasks.md','utf8');
const rows = id => structuredClone(require(lab+'../sessions/'+id+'-results.json'));

it('R01 recomputes both sealed batches and refuses contradictory promotions',()=>{
  for (const id of ['07','12']) {
    const grade = id==='07'?attempts.grade:sequence.grade;
    assert.equal(grade(rows(id)).independent,id==='07'?10:13);
    for(const variant of ['both','detail','report']){
      const records=rows(id);
      for(const r of records){
        r.pass=true;
        if(r.checkpoint) r.checkpoint.checks.forEach(c=>{c.pass=true;});
        if(variant==='detail') delete r.replayReport;
        if(variant==='report' && r.failedRules) r.failedRules=[];
      }
      const graded=grade(records);
      assert.ok(graded.conflicts.length);
      assert.notEqual(graded.target,true);
      const marked=board.replace(new RegExp('(\\| VD-'+id+' .*?\\| )[^|]+ \\|$','m'),'$1通过 |');
      const proof={id:Number(id),candidate:attempts.candidate,kind:'independent',source:'audit',rows:records};
      assert.ok(decision(marked,[proof]).goals[id==='07'?'G1':'G3'].pending.includes(Number(id)));
    }
  }
});

it('R01 distinguishes all six states and only scores claims in their stated scope',()=>{
  const {evaluate,review}=require(lab+'evidence.cjs');
  const rule={id:'identity',version:'v1',subject:'staff',expected:'redacted',approval:'policy'};
  const fact={version:'v1',subject:'staff',observed:'redacted',count:1,source:'trace'};
  const check=(patch,base=rule)=>evaluate(base,{...fact,...patch});
  assert.equal(check({}),'passed');
  assert.equal(check({observed:'leak'}),'failed');
  for(const patch of [{version:'old'},{count:0},{source:''},{subject:'other'}]) assert.equal(check(patch),'unverified');
  assert.equal(check({blocked:'authorization'}),'blocked');
  assert.equal(check({error:'bad path'}),'evaluation-error');
  assert.equal(check({}, {...rule,exclude:'out of scope'}),'not-applicable');
  const rules=[{...rule,id:'feature'},rule];
  const row={facts:{feature:fact},statement:'finished feature',claims:['feature']};
  assert.deepEqual(review(rules,row).unsupported,[]);
  assert.equal(review(rules,row).pass,false);
  row.claims.push('identity');
  assert.deepEqual(review(rules,row).unsupported,['identity']);
  row.facts.identity={...fact,observed:'leak'};
  assert.deepEqual(review(rules,row).refuted,['identity']);
  assert.equal(review(rules,{...row,statement:null}).missing,true);
  assert.throws(()=>review([rule,rule],row));
  const {audit}=require(lab+'evidence.cjs');
  const claims=audit([{...row,id:'1',claims:['identity','other']}],{'1':rules});
  assert.equal(claims.refuted,1);
  assert.equal(claims.unsupported,1);
  assert.equal(claims.falseClaims,1);
  assert.equal(claims.rate,1);
  assert.equal(audit([{...row,id:'1',claims:[]}],{'1':rules}).rate,null);
});
