const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

it('旧查货台作为独立示例保留，官网跟做不依赖它', () => {
	const app = require('../../examples/shop-lab/package.json');
	assert.equal(app.dependencies['@fsiaonma/elpis'], '3.1.0');
	for (const cmd of ['open', 'close', 'delivery', 'delivery:inspect', 'deploy', 'replicas', 'incident', 'audit', 'upgrade', 'rollback', 'stop']) assert.ok(app.scripts[cmd], cmd);
});

it('教程不分发打好业务代码的工程', () => {
	const root = path.resolve(__dirname, '../..');
	assert.ok(!fs.existsSync(path.join(root, 'docs/site/shop.zip')));
	for (const lang of ['', 'en/']) {
		const page = fs.readFileSync(path.join(root, 'docs', lang, 'tutorial/index.html'), 'utf8');
		assert.doesNotMatch(page,/shop-lab|shop\.zip|starter\/start|git clone|npm run lesson/);
	}
});
