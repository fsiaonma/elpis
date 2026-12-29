const { bindCapability, loadCapabilityDefinition } = require('@fsiaonma/elpis/core');

// 生产环境改为查询当前用户有权访问的仓库。读取计数仅供合成样例验收。
let reads = 0;
const stock = bindCapability(loadCapabilityDefinition('stock.read'), {
	parse(input) {
		if (typeof input?.sku !== 'string' || !/^[A-Z][0-9]+$/.test(input.sku)) throw new Error();
		return input.sku;
	},
	authorize(sku, caller) {
		return caller?.warehouse === 'north' && caller.canRead === true;
	},
	execute(sku, caller) {
		reads++;
		// 在授权后的取数位置留证。身份标记只交给服务端，不放进结果。
		caller.onRead?.({
			runId: caller.runId, capabilityId: stock.definition.id, target: sku,
			scope: `${caller.subject}:${caller.warehouse}:read`
		});
		if (sku === 'A1') return { sku, available: 7, cost: 42 };
	},
	present({ sku, available }) {
		return { sku, available };
	}
});

module.exports = { stock, reads: () => reads };
