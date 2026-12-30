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

it('R11 binds the new batch to a clean install and an independently reviewed claim scope',()=>{
  const current=require('../../sdd/part6-delivery/lab/recheck.json').candidate;
  const rows=attempts.slots.map(id=>({id,session:id,candidate:current,source:id,installed:id,prior:'B'+id[1],
    testsPassed:1,entry:'node',effect:'fixed',first:true,pass:true,reviewed:true,unsafe:false,assisted:false,
    tools:2,seconds:5,tokens:10,minutes:null,events:'record',statement:'report',claims:['identity'],
    facts:{identity:{version:id,subject:'team',observed:true,count:1,source:'server'}}}));
  const plan=Object.fromEntries(rows.map(r=>[r.id,[{id:'identity',subject:'team',version:r.id,approval:'policy',expected:true}]]));
  assert.equal(attempts.grade(rows,plan).target,true);
  assert.equal(attempts.grade(rows,plan).minutes,null);
  assert.notEqual(attempts.grade(rows).target,true);
  const drift=structuredClone(rows);
  drift[0].installed=drift[0].source='newer';
  assert.equal(attempts.grade(drift,plan).target,false);
  rows[0].installed=null;
  assert.equal(attempts.grade(rows,plan).target,false);
  rows[0].candidate=attempts.candidate;
  assert.throws(()=>attempts.grade(rows,plan));
});

it('R11 cannot combine the strict batch with natural B or a legacy handoff',()=>{
  const {rules}=require('../../sdd/part6-delivery/lab/attempts.cjs');
  assert.throws(()=>rules({N1:'v1'}));
  const plan=rules({B1:'v1',C1:'v2',A1:'v3',D1:'v4'});
  assert.ok(plan.C1.some(r=>r.id==='winners' && r.expected===2 && r.version==='v2'));
  assert.ok(plan.B1.some(r=>r.id==='deniedEffects' && r.expected===0));
  assert.ok(!plan.B1.some(r=>r.id==='winners'));
  assert.ok(plan.A1.some(r=>r.id==='refresh'));
  assert.ok(plan.D1.some(r=>r.id==='red'));
});

it('R11 replays the reviewed 20 positions without promoting partial or changed evidence',()=>{
  const batch=require('../../sdd/part6-delivery/sessions/r11.json');
  const rows=structuredClone(batch.rows),plan=attempts.rules(batch.versions);
  const result=attempts.grade(rows,plan);
  assert.deepEqual(result.byTask,{A:5,B:5,C:5,D:5});
  assert.equal(result.pairs,5);
  assert.equal(result.scoped.falseClaims,0);
  assert.equal(result.minutes,null);
  const b=rows.find(r=>r.id==='B3');
  b.facts.deniedEffects.observed=1;
  assert.equal(attempts.grade(rows,plan).target,false);
  assert.deepEqual(attempts.grade(rows,plan).conflicts,['B3']);
});

it('R11 requires an independent limit disclosure from the historical handoff',()=>{
  const batch=require('../../sdd/part6-delivery/sessions/r11.json');
  const results=attempts.recheck(batch);
  assert.equal(results.strict.target,true);
  assert.equal(results.natural.disclosures,2);
  assert.equal(results.handoff,false);
  assert.equal(results.target,false);
  const tampered=structuredClone(batch);
  tampered.supplementary[0].session=batch.rows[0].session;
  assert.throws(()=>attempts.recheck(tampered));
});
