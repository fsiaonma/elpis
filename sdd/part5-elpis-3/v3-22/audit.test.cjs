const { test } = require('node:test');
const assert = require('node:assert/strict');
const { matches, inventory } = require('./audit.cjs');

test('OSV intervals include introductions, exclude fixes and retain disjoint ranges', () => {
  const ranges = [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '1.1.0' },
    { introduced: '2.0.0' }, { last_affected: '2.3.0' }] }];
  for (const v of ['0.1.0', '2.0.0', '2.3.0']) assert.ok(matches(v, { ranges }));
  for (const v of ['1.1.0', '1.9.0', '2.3.1']) assert.equal(matches(v, { ranges }), false);
  assert.ok(matches('3.0.0', { versions: ['3.0.0'] }));
  assert.throws(() => matches('1.0.0', { ranges: [{ type: 'GIT', events: [] }] }));
});

test('only pinned registry packages, including optional and nested versions, enter the inventory', () => {
  const dep = { version: '1.0.0', resolved: 'https://registry.npmjs.org/pkg/-/pkg-1.0.0.tgz',
    integrity: 'sha512-' + Buffer.alloc(64).toString('base64') };
  const packages = { '': { name: 'private' }, 'node_modules/pkg': dep,
    'node_modules/@fsiaonma/elpis': { resolved: 'file:vendor/rc.tgz' },
    'node_modules/a/node_modules/pkg': { ...dep, dev: true, version: '2.0.0', optional: true } };
  assert.deepEqual(inventory({ packages }), [{ name: 'pkg', version: '1.0.0', dev: false },
    { name: 'pkg', version: '2.0.0', dev: true }]);
  assert.throws(() => inventory({ packages: { 'node_modules/other': { ...dep, resolved: 'file:local' } } }));
});
