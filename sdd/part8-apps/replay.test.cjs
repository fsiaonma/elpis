const assert = require('node:assert/strict');
const {test} = require('node:test');
const {plan} = require('./replay.cjs');
test('only listed apps, full revisions and approved build commands',()=>{
  assert.throws(()=>plan('other','baseline'));
  assert.throws(()=>plan('radar','main'));
  assert.throws(()=>plan('demo','00'));
  assert.deepEqual(plan('demo','baseline').commands,['build:modules','build:prod']);
  assert.ok(plan('demo','a'.repeat(40)).commands.includes('test'));
});
