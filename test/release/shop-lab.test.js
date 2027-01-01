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
	for (const cmd of ['open', 'close', 'delivery', 'delivery:inspect', 'deploy', 'replicas', 'incident', 'audit', 'upgrade', 'rollback', 'stop']) assert.ok(app.scripts[cmd], cmd);
});

it('练习包打开后每步只复制一句话，无需手写安装命令、路径或编号', () => {
	for (const lang of ['', 'en/']) {
		const page = fs.readFileSync(path.resolve(__dirname, '../../docs', lang, 'tutorial/index.html'), 'utf8');
		const steps = [...page.matchAll(/<article id="how-to-(\w+)"[\s\S]*?<\/article>/g)];
		for (const [html, id] of steps) {
			for (const key of ['plain', 'elpis', 'help']) {
				const phrase = html.split('class="shop-' + key + '"')[1].split('<p>')[1].split('</p>')[0];
				assert.ok(phrase.length > 0 && phrase.length <= (lang ? 105 : key === 'plain' ? 42 : 25), id + ' ' + phrase);
				assert.doesNotMatch(phrase, /https?:|npm\b|\.js\b|\.shop|README|runId|@fsiaonma|--|<|\//i);
			}
		}
		assert.match(steps[0][0], /href="(?:\.\.\/){1,2}site\/shop.zip" download="shop.zip"/);
	}
});

it('查货台下载包含工程说明，与已跟踪的练习源码逐字一致，不打包运行现场', () => {
	const { execFileSync } = require('node:child_process');
	const cwd = path.resolve(__dirname, '../../examples/shop-lab');
	const archive = path.resolve(cwd, '../../docs/site/shop.zip');
	const files = execFileSync('git', ['ls-files', '-z', '--', '.'], { cwd }).toString().split('\0').filter(Boolean);
	const entries = execFileSync('unzip', ['-Z1', archive]).toString().trim().split('\n').filter(x => !x.endsWith('/'));
	assert.ok(entries.includes('shop/AGENTS.md'));
	assert.deepEqual(entries.sort(), files.map(file => 'shop/' + file).sort());
	for (const entry of entries) {
		assert.doesNotMatch(entry, /(?:^|\/)(?:\.\.|\.shop|\.elpis|node_modules|\.env)(?:\/|$)|\.(?:pem|key)$/);
		assert.ok(execFileSync('unzip', ['-p', archive, entry]).equals(fs.readFileSync(path.resolve(cwd, entry.slice(5)))), entry);
	}
});
