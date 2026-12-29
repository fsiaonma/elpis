// Run from the application root after npm ci.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const name = '@fsiaonma/elpis';
const pin = {
  version: '3.0.0',
  resolved: 'https://registry.npmjs.org/@fsiaonma/elpis/-/elpis-3.0.0.tgz',
  integrity: 'sha512-NhUyRGwgxxNjacjYIQH9z+yP+zODzCkn1PReWbopBBJdcNjjNwlu9ZdAAY+CK8jCPxHSY+dIcbQSvOHqaGV8iw=='
};
function check(pkg, lock) {
  for (const root of [pkg,lock.packages['']]) assert.equal(root.dependencies[name],pin.version);
  const row = lock.packages['node_modules/'+name];
  assert.ok(!row.link);
  for (const [key,value] of Object.entries(pin)) assert.equal(row[key],value,key);
}
function installed() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  assert.ok(major > 22 || major === 22 && minor >= 12, 'Requires Node.js >=22.12');
  const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
  check(read('package.json'),read('package-lock.json'));
  const root = path.join(fs.realpathSync('.'),'node_modules',name);
  assert.equal(fs.realpathSync(root),root);
  assert.equal(read(path.join(root,'package.json')).version,pin.version);
  // Resolve from the consumer even when this checker is inside the framework repository.
  const fromApp = require('node:module').createRequire(path.resolve('package.json'));
  for (const subpath of ['', '/nest', '/core']) {
    const file = fromApp.resolve(name+subpath);
    assert.ok(fs.realpathSync(file).startsWith(root+path.sep),file);
  }
  console.log(name, pin.version,'local package and lock OK');
}
module.exports = { check, installed, pin };
if (require.main === module) installed();
