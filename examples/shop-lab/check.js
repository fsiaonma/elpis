const assert = require('node:assert/strict');
const { stock, reads } = require('./src/stock');
async function check() {
  const clerk = { warehouse:'north', subject:'lin', canRead:true };
  for (const actor of [{}, {...clerk,canRead:false}, {...clerk, warehouse:'south'}]) {
    await assert.rejects(stock.invoke({sku:'A1', ...clerk},actor),{code:'CAPABILITY_FORBIDDEN'});
  }
  assert.equal(reads(), 0);
  assert.deepEqual(await stock.invoke({sku:'A1'},clerk),{sku:'A1',available:7});
  assert.equal(reads(), 1);
  await assert.rejects(stock.invoke({sku:'A2'},clerk),{code:'CAPABILITY_NO_RESULT'});
  console.log('stock.read OK');
}
check().catch(e=>{console.error(e);process.exitCode=1});
