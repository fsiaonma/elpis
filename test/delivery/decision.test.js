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
