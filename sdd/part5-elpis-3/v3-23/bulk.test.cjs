const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rows, payload, inspect, inventory } = require('./bulk.cjs');
const dep = (name, version, extra) => ({
  version,
  resolved: 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').pop() + '-' + version + '.tgz',
  integrity: 'sha512-' + Buffer.alloc(64).toString('base64'), ...extra
});

test('只取生产版本，处理别名、重复路径、可选生产依赖和开发专用依赖', () => {
  const list = rows({ '': { name: 'private-root' },
    'node_modules/alias': dep('@org/module', '1.0.0', { name: '@org/module', devOptional: true }),
    'node_modules/pkg': dep('pkg', '2.0.0', { optional: true }),
    'node_modules/tool/node_modules/pkg': dep('pkg', '2.0.0'),
    'node_modules/another/node_modules/pkg': dep('pkg', '1.2.0'),
    'node_modules/tool': dep('tool', '1.0.0', { dev: true, optional: true }) });
  assert.deepEqual(payload(list), { '@org/module': ['1.0.0'], pkg: ['1.2.0', '2.0.0'] });
});

test('锁发生变化、私有条目、项目自身、非法来源或版本均中止', () => {
  for (const patch of [{ private: true }, { link: true }, { version: 'bad' }, { resolved: 'file:local.tgz' },
    { resolved: 'https://registry.npmjs.org/pkg/-/pkg-1.0.0.tgz?private=1' }, { name: 'other' }]) {
    assert.throws(() => rows({ 'node_modules/pkg': dep('pkg', '1.0.0', patch) }));
  }
  assert.throws(() => rows({ 'node_modules/@fsiaonma/elpis': dep('@fsiaonma/elpis', '3.0.0') }));
  assert.throws(() => inventory(Buffer.from('{}'), 'different'), /digest/);
});

test('分别匹配受影响版本，遇到错误体、未知名称、异常范围或非公告数据停止', () => {
  const items = [['pkg', '1.0.0'], ['pkg', '2.0.0']];
  const hit = { id: 17, name: 'pkg', severity: 'high', vulnerable_versions: '<2.0.0' };
  assert.deepEqual(inspect({}, items), []);
  assert.deepEqual(inspect({ pkg: [hit] }, items), [{ name: 'pkg', version: '1.0.0', id: 17, severity: 'high' }]);
  for (const bad of [[], null, { error: 'bad' }, { other: [hit] }, { pkg: {} },
    { pkg: [{ ...hit, vulnerable_versions: 'invalid' }] }, { pkg: [{ ...hit, name: 'unrelated' }] }]) {
    assert.throws(() => inspect(bad, items));
  }
});
