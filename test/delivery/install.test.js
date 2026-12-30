const assert = require('node:assert/strict');
const {inspect} = require('../../sdd/part6-delivery/lab/install.cjs');
describe('VD-02 recovery before running a starter', () => {
  it('distinguishes offline cache misses, conflicting directories, wrong build and missing files', () => {
    const base = {lock:{version:'3.0.0',integrity:'reviewed'},template:true,guide:true};
    const check = patch => inspect({...base,...patch},base.lock);
    assert.equal(check({}),'ready');
    assert.match(check({lock:null}),/cache/);
    assert.match(check({existing:true}),/new directory/);
    assert.match(check({lock:{...base.lock,integrity:'other'}}),/restore/);
    assert.match(check({delivery:false}),/delivery/);
    assert.match(check({template:false}),/guide/);
    assert.match(check({guide:false}),/restore/);
  });
});
