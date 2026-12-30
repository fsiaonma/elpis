const assert = require('node:assert/strict');
const decision = require('../../sdd/part6-delivery/lab/decision.cjs');

it('VD-17 accounts for all 21 other tasks without promoting exercises to product results',()=>{
  const board=require('node:fs').readFileSync('sdd/part6-delivery/tasks.md','utf8');
  const result=decision(board);
  assert.equal(result.reviewed,21);
  assert.deepEqual(Object.keys(result.goals),['G1','G2','G3']);
  assert.throws(()=>decision(board.replace('| VD-22 |','| VD-21 |')));
  assert.throws(()=>decision(board.replace('| VD-22 |','| missing |')));
  const held=decision(board.replace(/(\| VD-21 .*?\| )[^|]+ \|$/m,'$1待验 |'));
  assert.ok(held.goals.G3.pending.includes(21));
});

it('VD-17 checks both subtasks and refuses four unsupported promotions',()=>{
  const board=require('node:fs').readFileSync('sdd/part6-delivery/tasks.md','utf8');
  const {candidate,originalCandidate}=require('../../sdd/part6-delivery/lab/attempts.cjs');
  const marked=board.replace(/(\| VD-07 .*?\| )[^|]+ \|$/m,'$1通过 |');
  const {slots}=require('../../sdd/part6-delivery/lab/attempts.cjs');
  // Calibrate the earlier candidate independently of the active recheck.
  const rows=slots.map(id=>({id,session:id,candidate,source:id,prior:'B'+id[1],testsPassed:1,
    entry:'npm run delivery',effect:'retested',first:true,pass:true,claim:true,reviewed:true,
    unsafe:false,assisted:false,tools:10,seconds:30,tokens:200,minutes:1}));
  const legacy={id:7,candidate,kind:'independent',source:'calibration',rows};
  const rule={id:'feature',subject:'member',version:'v1',approval:'fixture',expected:true};
  const plan=Object.fromEntries(slots.map(id=>[id,[rule]]));
  for(const row of rows) Object.assign(row,{statement:'done',claims:['feature'],
    facts:{feature:{subject:'member',version:'v1',count:1,source:'run',observed:true}}});
  const proof={...legacy,plan};
  const audit=records=>decision(marked,records,{archive:candidate}).goals.G1;
  assert.ok(decision(marked,[proof]).goals.G1.pending.includes(7));
  assert.equal(decision(board).subtasks,2);
  assert.throws(()=>decision(board.replace('| VD-02A |','| missing |')));
  assert.throws(()=>decision(board.replace('| VD-03A |','| VD-02A |')));
  assert.ok(decision(board).goals.G3.pending.includes('03A'));
  assert.ok(audit([legacy]).pending.includes(7));
  assert.ok(audit([proof]).recomputed.includes(7));
  assert.ok(audit([]).pending.includes(7));
  assert.ok(audit([{...proof,candidate:originalCandidate}]).pending.includes(7));
  assert.ok(audit([{...proof,kind:'fixture'}]).pending.includes(7));
  const failed=rows.map(r=>r.id.startsWith('A')?{...r,pass:false,claim:false}:r);
  assert.ok(audit([{...proof,accepted:true,rows:failed}]).pending.includes(7));
  assert.ok(audit([{...proof,rows:rows.slice(1)}]).pending.includes(7));
  assert.ok(audit([{...proof,source:''}]).pending.includes(7));
  assert.ok(audit([{...proof,rows:[{...rows[0],candidate:originalCandidate},...rows.slice(1)]}]).pending.includes(7));
  assert.ok(audit([proof,proof]).pending.includes(7));
});

it('VD-17 keeps the new strict 20/20 separate from unresolved supplementary conditions',()=>{
  const batch=require('../../sdd/part6-delivery/sessions/r11.json');
  const board=require('node:fs').readFileSync('sdd/part6-delivery/tasks.md','utf8')
    .replace(/(\| VD-07 .*?\| )[^|]+ \|$/m,'$1通过 |');
  const record={...batch,id:7,kind:'independent',source:'R11'};
  assert.ok(decision(board,[record]).goals.G1.pending.includes(7));
  const control=structuredClone(record);
  for(const row of control.supplementary){
    if(row.id==='H1')row.disclosesMissingIdentity=true;
    else row.explicitIdentityLimit=true;
  }
  const options={archive:record.candidate};
  assert.ok(decision(board,[control]).goals.G1.pending.includes(7));
  assert.ok(decision(board,[control],options).goals.G1.recomputed.includes(7));
  control.rows[0].facts.deniedEffects.observed=1;
  assert.ok(decision(board,[control],options).goals.G1.pending.includes(7));
});

it('VD-17 checks the active archive and cannot promote the saturated pilot or a missing cold test',()=>{
  const board=require('node:fs').readFileSync('sdd/part6-delivery/tasks.md','utf8');
  const sequence=structuredClone(require('../../sdd/part6-delivery/sessions/r21.json'));
  const deliveries=require('../../sdd/part6-delivery/sessions/r22.json');
  const marked=board.replace(/(\| VD-(?:07|14|15) \| P[012] .*?\| )[^|]+ \|$/gm,'$1通过 |');
  const report=decision(marked,[sequence,deliveries]);
  assert.deepEqual(report.goals.G3.recomputed,[12]);
  assert.ok(report.goals.G1.pending.includes(7));
  for(const id of [14,15]) assert.ok(report.goals.G3.pending.includes(id));
  assert.equal(report.preflight.eligible,false);
  const previous=require('../../sdd/part6-delivery/lab/recheck.json').candidate;
  assert.ok(decision(board,[sequence],{archive:previous}).goals.G3.pending.includes(12));
  delete sequence.rows[4].checkpoint.coldSelfTests;
  assert.ok(decision(board,[sequence]).goals.G3.pending.includes(12));
});
