const { stock } = require('./stock');

module.exports = {
	name: 'read-stock',
	description: '查询指定商品的库存',
	inputSchema: { type: 'object', properties: { sku: { type: 'string' } }, required: ['sku'] },
	capability: { definition: stock.definition, revision: require('./binding').revision },
	execute(input, ctx) {
		return stock.invoke(input, { ...ctx.context?.caller, runId: ctx.runId });
	}
};
