const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

it('官网双语教程展示同一工程的部署、请求取证与回退命令', () => {
	const root = path.resolve(__dirname, '../..');
	for (const lang of ['', 'en/']) {
		const page = fs.readFileSync(path.join(root, 'docs', lang, 'tutorial/index.html'), 'utf8');
		const articles = [...page.matchAll(/<article id="how-to-(\w+)"[\s\S]*?<\/article>/g)];
		assert.equal(articles.length, 15);
		for (const [html] of articles) {
			for (const key of ['plain', 'elpis', 'difference', 'check', 'help']) assert.ok(html.includes('shop-' + key));
		}
		for (const term of ['examples/shop-lab', 'npm run deploy', 'npm run replicas', 'npm run incident', 'npm run audit', 'npm run upgrade', 'npm run rollback', 'npm run stop']) {
			assert.ok(page.includes(term), term);
		}
	}
	const app = require('../../examples/shop-lab/package.json');
	assert.equal(app.dependencies['@fsiaonma/elpis'], '3.1.0');
	for (const cmd of ['delivery', 'delivery:inspect', 'deploy', 'replicas', 'incident', 'audit', 'upgrade', 'rollback', 'stop']) assert.ok(app.scripts[cmd], cmd);
});
