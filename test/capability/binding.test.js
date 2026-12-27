const assert = require('node:assert/strict');
const { bindCapability, queryCapability, CapabilityError } = require('@fsiaonma/elpis/nest');

const definition = {
	id: 'stock.read', purpose: '查库存', contract: 'sku → count', implementation: 'Inventory.get'
};

describe('V3-02 绑定能力', () => {
	it('原声明仍可独立查询，只有显式调用才按解析、授权、读取、筛选顺序运行', async () => {
		assert.equal(typeof bindCapability, 'function');
		assert.equal(require('@fsiaonma/elpis').bindCapability, bindCapability);
		const events = [];
		const stock = bindCapability(definition, {
			parse({ sku }) { events.push('parse'); return sku; },
			async authorize(sku, actor) { events.push([sku, actor]); return true; },
			execute(sku) { events.push(sku); return { count: 42, internal: 'private' }; },
			present(row) { events.push('present'); return row.count; }
		});
		const view = queryCapability(definition.id, [stock.definition]);
		assert.equal(view.id, definition.id);
		assert.equal(view.invoke, undefined);
		assert.deepEqual(events, []);
		assert.equal(await stock.invoke({ sku: 'x', actor: 'forged' }, 'trusted'), 42);
		assert.deepEqual(events, ['parse', ['x', 'trusted'], 'x', 'present']);
	});

	it('明确授权之前禁止读取。拒绝假值、非布尔值、缺少授权函数和异步授权失败', async () => {
		let reads = 0;
		for (const authorize of [undefined, () => false, () => 'yes', async () => { throw Error('private'); }]) {
			const cap = bindCapability(definition, {
				parse: x => x, authorize, execute() { reads++; }, present: x => x
			});
			await assert.rejects(cap.invoke('x', null), {
				code: 'CAPABILITY_FORBIDDEN', message: 'CAPABILITY_FORBIDDEN'
			});
		}
		assert.equal(reads, 0);
	});

	it('缺失结果、解析错误、内部异常和输出失败分开处理，不能回退到原始结果', async () => {
		const fail = () => { throw Error('private'); };
		for (const [override, code] of [
			[{ parse: fail }, 'CAPABILITY_INVALID_INPUT'],
			[{ execute: async () => undefined }, 'CAPABILITY_NO_RESULT'],
			[{ execute: fail }, 'CAPABILITY_FAILED'],
			[{ present: undefined }, 'CAPABILITY_FAILED'],
			[{ present: () => undefined }, 'CAPABILITY_FAILED'],
			[{ present: async () => fail() }, 'CAPABILITY_FAILED']
		]) {
			const cap = bindCapability(definition, {
				parse: x => x, authorize: () => true, execute: () => ({ internal: 'private' }), present: fail,
				...override
			});
			await assert.rejects(cap.invoke('x', {}), error =>
				error instanceof CapabilityError && error.code === code && error.message === code && !error.cause);
		}
	});
});
