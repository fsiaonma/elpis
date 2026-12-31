const assert = require('node:assert/strict');
const { history, score, protocol } = require('../../sdd/part6-delivery/lab/baseline.cjs');

describe('VD-01 independent scoring', () => {
  it('reproduces sealed attempts without guessing claims', () => {
    assert.deepEqual(history(), { attempts:18, normal:17, independent:9, gap:8, claims:null });
    assert.equal(protocol.start.stars, 635);
  });
  it('keeps self-tests, missing declarations and false positives separate', () => {
    assert.deepEqual(score([{testsPassed:2, pass:false}, {claim:true, pass:false}, {pass:true, claim:false}]),
      { attempts:3, independent:1, selfTested:1, claims:1, missing:1, falseClaims:1, rate:1 });
    assert.equal(score([]).rate, null);
  });
});
