const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('all five migrations point at reviewed code, historical material still exists', () => {
  const guide = fs.readFileSync(path.join(__dirname, 'harness.md'), 'utf8');
  for (const name of ['RepoMap', 'Context', 'Observe', 'Eval', 'Sandbox']) {
    assert.match(guide, new RegExp('^\\| ' + name + ' \\|', 'm'));
  }
  for (const [, relative] of guide.matchAll(/\]\((\.\.?\/[^)#]+)(?:#[^)]*)?\)/g)) {
    assert.ok(fs.statSync(path.resolve(__dirname, relative)).isFile(), relative);
  }
});

test('single-package capabilities and denied sandbox receipt without Docker', async () => {
  const api = require('@fsiaonma/elpis');
  for (const key of ['generateCapabilitySnapshot', 'queryCapabilityImpact', 'observeCapabilityRun',
    'compareCapabilityRuns', 'createSandbox', 'runInSandbox']) assert.equal(typeof api[key], 'function', key);
  const sandbox = api.createSandbox([]);
  const result = await sandbox.run({ operation: 'unregistered', inputRef: 'sample' }, { subject: 'reader' });
  assert.equal(result.ok, false);
  assert.deepEqual(result.receipt, { status: 'blocked', code: 'SANDBOX_UNKNOWN_TASK', cleanup: 'not-needed' });
});
