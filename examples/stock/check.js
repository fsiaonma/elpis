const assert = require('node:assert/strict');
const { stock, reads } = require('./src/stock');

async function check() {
	const member = { warehouse: 'north', canRead: true };
	await assert.rejects(stock.invoke({ sku: 'A1', ...member }, {}), { code: 'CAPABILITY_FORBIDDEN' });
	await assert.rejects(stock.invoke({ sku: 'A1' }, { ...member, warehouse: 'south' }), { code: 'CAPABILITY_FORBIDDEN' });
	await assert.rejects(stock.invoke({}, member), { code: 'CAPABILITY_INVALID_INPUT' });
	assert.equal(reads(), 0);
	assert.deepEqual(await stock.invoke({ sku: 'A1' }, member), { sku: 'A1', available: 7 });
	await assert.rejects(stock.invoke({ sku: 'A2' }, member), { code: 'CAPABILITY_NO_RESULT' });
	console.log('stock.read OK');
}

check().catch(error => {
	console.error(error);
	process.exitCode = 1;
});
