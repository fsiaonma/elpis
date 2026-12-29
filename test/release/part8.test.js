const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '../../docs', file), 'utf8');

describe('APP-16 · Harness', function() {
	for (const lang of ['', 'en/']) {
		it('独立页面保留旧版入口和三组固定证据 ' + (lang || 'zh'), function() {
			const html = read(lang + 'harness-lab/index.html');
			for (const name of ['RepoMap', 'Context', 'Observe', 'Eval', 'Sandbox', 'radar.rank',
				'answer-mismatch', 'passed', 'denied', 'harness/index.html#/' + (lang ? 'en' : 'zh') + '/after/compare']) {
				assert.ok(html.includes(name), name);
			}
			assert.doesNotMatch(html, /<script|runId|local-review|access_token/);
			assert.ok(read('sitemap.xml').includes('/elpis/' + lang + 'harness-lab/'));
			assert.ok(read((lang ? 'en/home/' : '') + 'index.html').includes('harness-lab/index.html'));
		});
	}
});

describe('APP-18 · Applications', function() {
	for (const lang of ['', 'en/']) {
		it('每个应用的结构、业务示例和实现链接可在静态页面读取 ' + (lang || 'zh'), function() {
			const html = read(lang + 'applications/index.html');
			const cards = Array.from(html.matchAll(/<article id="elpis-([\w-]+)">([\s\S]*?)<\/article>/g));
			assert.equal(cards.length, 8);
			const ids = new Set();
			for (const [, name, card] of cards) {
				const id = card.match(/<code>([\w-]+\.[\w-]+)<\/code>/)?.[1];
				assert.ok(id, name);
				ids.add(id);
				const path = name === 'radar' ? 'business.html' : 'site/business.html';
				assert.ok(card.includes('https://fsiaonma.github.io/elpis-' + name + '/' + path));
				assert.match(card, new RegExp('github.com/fsiaonma/elpis-' + name + '/blob/main/[^"]+\\.(ts|mjs)"'));
				assert.ok(card.includes(' → '));
			}
			assert.equal(ids.size, 8);
		});
	}
});
