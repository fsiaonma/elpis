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

test('fresh installations require business, impact, and static site checks', () => {
  const { checks } = require('./replay.cjs');
  for (const {id} of require('./apps.json')) {
    assert.deepEqual(checks(id, true), []);
    const cmds = checks(id, false).map(args => args.join(' '));
    assert.ok(cmds.includes('npm run verify:impact') && cmds.includes('npm run verify:business'));
    assert.ok(cmds.some(line => line.includes('check-site.cjs')));
    assert.ok(cmds.at(-1).includes('browser.cjs ' + id));
    assert.equal(cmds.includes('node scripts/check-trace.cjs'), ['lens','careermap'].includes(id));
  }
});
