const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { queryCapability } = require('@fsiaonma/elpis/nest');
const { AgentScannerService } = require('../../dist/ai/agent/agent-scanner.service');

const definition = {
	id: 'inventory.read', purpose: '读取库存', contract: 'InventoryResult',
	implementation: 'InventoryService.read'
};

function run(mode, id, status = 0) {
	const args = [require.resolve('./sample'), mode];
	if (id) args.push(id);
	const result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 10000 });
	assert.ifError(result.error);
	assert.equal(result.status, status, result.stdout + result.stderr);
	assert.equal(result.stderr, '');
	assert.doesNotMatch(result.stdout, /mock-|privateField|apiKey|prompt|inputSchema|execute/);
	const data = JSON.parse(result.stdout);
	if (status) return data.error;
	assert.deepEqual(data.calls, { service: 0, skill: 0 });
	return data.view;
}

describe('V3-01 只读能力查询', function() {
	this.timeout(15000);

	it('传统入口不要求 Agent、注册表或密钥，保留契约、实现和可执行的验证入口', () => {
		const view = run('traditional');
		assert.equal(view.id, 'project.query');
		assert.equal(view.purpose, '按项目键查找项目配置');
		assert.match(view.contract, /ReturnType<ProjectService\["get"\]>/);
		assert.equal(view.implementation, 'app/modules/project/project.service.ts#ProjectService.get');
		assert.deepEqual(view.entries, ['app/modules/project/project.controller.ts#ProjectController.get']);
		assert.equal(view.verify, 'test/capability/query.test.js');
		assert.equal(view.source, 'application');
		assert.deepEqual(view.bindings, []);
	});

	for (const status of ['registered', 'missing', 'unknown']) {
		it('在真实 Nest 上下文独立核对 Agent 声明、Skill 注册与未取证项 · ' + status, () => {
			const view = run(status);
			assert.deepEqual(view.bindings, [{
				skill: 'project-query', agents: ['project-assistant'], registration: status,
				sources: {
					agents: 'AgentScannerService.list',
					registration: status === 'unknown' ? null : 'SkillScannerService.get'
				}
			}]);
			assert.deepEqual(view.gaps, ['authorization', 'execution', 'acceptance']);
		});
	}

	it('未知名称与重复 ID 以不同错误退出，拒绝重复集内的任意查询', () => {
		assert.equal(run('traditional', 'mock-secret', 1), 'CAPABILITY_NOT_FOUND');
		assert.equal(run('duplicate', null, 1), 'DUPLICATE_CAPABILITY_ID');
		const all = [definition, { ...definition, id: 'other' }, definition];
		assert.throws(() => queryCapability('other', all), { code: 'DUPLICATE_CAPABILITY_ID' });
		assert.throws(() => queryCapability('INVENTORY.READ', [definition]), { code: 'CAPABILITY_NOT_FOUND' });
		assert.throws(() => queryCapability('toString', []), { code: 'CAPABILITY_NOT_FOUND' });
	});

	it('根入口复用同一查询。只投影目标业务的白名单字段，不序列化实例、执行函数或附加属性', () => {
		assert.equal(require('@fsiaonma/elpis').queryCapability, queryCapability);
		const item = {
			...definition, entries: ['StockController.get'], apiKey: 'mock-secret',
			get prompt() { assert.fail('read private field'); },
			execute() { assert.fail('executed'); },
			toJSON() { assert.fail('serialized'); }
		};
		item.service = item;
		const view = queryCapability(item.id, [item, { ...definition, id: 'other', purpose: 'mock-secret' }]);
		assert.deepEqual(JSON.parse(JSON.stringify(view)), {
			...definition, entries: ['StockController.get'], source: 'application',
			bindings: [], gaps: ['authorization', 'execution', 'acceptance']
		});
		view.entries.push('other');
		assert.deepEqual(item.entries, ['StockController.get']);
	});

	it('公开引用必须是文本，不能通过嵌套对象或数组字段导出载荷', () => {
		const privateData = { key: 'mock-secret' };
		for (const extra of [
			{ id: '' }, { purpose: ' ' }, { implementation: privateData }, { contract: privateData },
			{ entries: [privateData] }, { skills: [privateData] }, { verify: privateData }
		]) {
			const item = { ...definition, ...extra };
			assert.throws(() => queryCapability(item.id, [item]), err =>
				err.code === 'INVALID_CAPABILITY' && !err.message.includes('mock-secret'));
		}
	});

	it('Agent 元数据损坏时不暴露对象或伪造消费关系，独立保留 Skill 的注册事实', () => {
		const item = { ...definition, skills: ['lookup'] };
		for (const agent of [
			{ name: { token: 'mock-secret' }, skills: ['lookup'] },
			{ name: 'wrong', skills: 'other-lookup' }
		]) {
			const context = {
				get: token => token === AgentScannerService
					? { isReady: true, list: () => [agent] }
					: { isReady: true, get: () => ({ name: 'lookup' }) }
			};
			const binding = queryCapability(item.id, [item], context).bindings[0];
			assert.equal(binding.agents, null);
			assert.equal(binding.sources.agents, null);
			assert.equal(binding.registration, 'registered');
		}
	});
});
