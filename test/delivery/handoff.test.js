const assert = require('node:assert/strict');
const handoff = require('../../sdd/part6-delivery/lab/handoff.cjs');

it('VD-13 requires both tools on both matched tasks in fresh sessions',()=>{
  const {candidate}=require('../../sdd/part6-delivery/lab/attempts.cjs');
  const rows=['codex','other'].flatMap(tool=>['recommend','debug'].map(task=>({candidate,tool,task,model:'test',
    source:task,judge:'v1',permissions:'local',session:tool+task,budget:'same',mode:'auto',evidence:'ref',instructions:['AGENTS.md'],actions:['npm run delivery'],
    rules:true,access:true,repair:true,regression:true,handoff:true})));
  assert.equal(handoff(rows).target,true);
  assert.equal(handoff(rows.slice(1)).target,null);
  const change=patch=>[{...rows[0],...patch},...rows.slice(1)];
  assert.equal(handoff(change({mode:'guided'})).target,false);
  assert.equal(handoff(change({actions:[]})).target,null);
  assert.equal(handoff(change({instructions:[]})).target,null);
  assert.throws(()=>handoff(change({tool:' codex'})));
  assert.equal(handoff(change({access:false})).target,false);
  assert.throws(()=>handoff(change({source:'different'})));
  assert.throws(()=>handoff(change({session:rows[1].session})));
});
