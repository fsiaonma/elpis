const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pin, check } = require('./verify-elpis.cjs');
const name = '@fsiaonma/elpis';
const pkg = { dependencies: { [name]: '3.0.0' } };
const file = { packages: { '':pkg, ['node_modules/'+name]:pin } };
test('exact approved package, including registry origin and integrity', () => {
  check(pkg,file);
  for (const diff of [{link:true},{version:'2.2.0'},{resolved:'file:dev.tgz'},{integrity:'bad'}]) {
    const lock=structuredClone(file);
    Object.assign(lock.packages['node_modules/'+name],diff);
    assert.throws(()=>check(pkg,lock));
  }
  assert.throws(()=>check({ dependencies: { [name]: '^3.0.0' } },file));
  const lock=structuredClone(file);
  lock.packages[''].dependencies[name]='2.2.0';
  assert.throws(()=>check(pkg,lock));
});

test('central check resolves all public entry points relative to the consumer', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const {spawnSync} = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-consumer-'));
  try {
    const installed = path.join(dir, 'node_modules', name);
    fs.mkdirSync(installed, {recursive:true});
    fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({name:'consumer',...pkg}));
    fs.writeFileSync(path.join(dir,'package-lock.json'),JSON.stringify(file));
    fs.writeFileSync(path.join(installed,'package.json'), JSON.stringify({name,version:pin.version}));
    for (const entry of ['index','core','nest']) fs.writeFileSync(path.join(installed,entry+'.js'),'');
    const check = () => spawnSync(process.execPath,[require.resolve('./verify-elpis.cjs')], {cwd:dir});
    assert.equal(check().status,0);
    fs.unlinkSync(path.join(installed,'nest.js'));
    assert.notEqual(check().status,0);
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
