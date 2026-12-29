const assert = require('node:assert/strict');
const { DatabaseProvider } = require('../../nest');
const manifest = require('../../package.json');
const { packages } = require('../../package-lock.json');

describe('V3-17 DatabaseProvider 与生产依赖', () => {
	it('发布声明、锁和实际加载的 Knex 一致，排除 GHSA-4jv9-3563-23j3 影响范围', () => {
		const version = require('knex/package.json').version;
		assert.equal(packages['node_modules/knex'].version, version);
		assert.equal(packages[''].dependencies.knex, manifest.dependencies.knex);
		// 2.4.0 起修复。当前使用已实测的 3.x，防止还原旧范围或混入旧副本。
		assert.match(manifest.dependencies.knex, /^\^3\.\d+\.\d+$/);
		for (const [name, dep] of Object.entries(packages)) {
			if (name.endsWith('/node_modules/knex') || name === 'node_modules/knex') {
				if (!dep.dev) assert.match(dep.version, /^3\.\d+\.\d+$/, name);
			}
		}
	});

	it('两个入口共享同一令牌，未配置数据库时可直接关闭', async () => {
		assert.equal(require('../../index').DatabaseProvider, DatabaseProvider);
		const provider = new DatabaseProvider({ get(key) { assert.equal(key, 'db'); } });
		assert.equal(provider.db, undefined);
		await provider.onModuleDestroy();
	});

	it('mysql2 保留字段、租户条件、分页和绑定顺序，构造查询不连接数据库', async () => {
		const provider = new DatabaseProvider({ get: () => ({
			client: 'mysql2', connection: { socketPath: '/nonexistent/elpis-test.sock' }, pool: { min: 0, max: 1 }
		}) });
		const { db } = provider;
		const pool = db.client.pool;
		try {
			assert.equal(db.client.driver, require('mysql2'));
			assert.equal(pool.max, 1);
			const source = db('stock').where({ tenant: 'north' }).andWhere('sku', '=', "Kid's");
			const query = source.clone().select('id', 'sku').orderBy('id', 'asc').limit(3).offset(1);
			assert.deepEqual(query.toSQL().toNative(), {
				sql: 'select `id`, `sku` from `stock` where `tenant` = ? and `sku` = ? order by `id` asc limit ? offset ?',
				bindings: ['north', "Kid's", 3, 1]
			});
			assert.deepEqual(source.update({ available: 7 }).toSQL().bindings, [7, 'north', "Kid's"]);
			assert.throws(() => db('stock').where('tenant', undefined).toSQL());
			assert.equal(pool.numUsed() + pool.numFree(), 0);
		} finally {
			await provider.onModuleDestroy();
		}
		assert.equal(pool.destroyed, true);
	});
});
