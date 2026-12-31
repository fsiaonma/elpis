const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '../../docs', file), 'utf8');

describe('WEB-09 · 下线 Harness 展示页', function() {
	for (const lang of ['', 'en/']) {
		it('导航移除展示页，旧书签指向同语言的维护指南 ' + (lang || 'zh'), function() {
			for (const dir of [lang ? 'en/home/' : '', lang + 'applications/']) {
				assert.doesNotMatch(read(dir + 'index.html'), /harness-lab|>Harness<|class="site lab"/);
			}
			assert.doesNotMatch(read('sitemap.xml'), /harness-lab/);
			const html = read(lang + 'harness-lab/index.html');
			assert.match(html, /name="robots" content="noindex"/);
			assert.match(html, /http-equiv="refresh" content="0; url=.*#guide\/ai-maintenance\.md"/);
		});
	}
});

describe('APP-18 · Applications', function() {
	for (const lang of ['', 'en/']) {
		it('每个应用的结构、业务示例和实现链接可在静态页面读取 ' + (lang || 'zh'), function() {
			const html = read(lang + 'applications/index.html');
			const cards = Array.from(html.matchAll(/<article id="elpis-([\w-]+)">([\s\S]*?)<\/article>/g));
			assert.equal(cards.length, 12);
			const ids = new Set();
			const additions = {
				chenguang: ['sea.quote', 'app/modules/sea/core.ts'],
				sprout: ['family.plan', 'app/core/guide.ts'],
				rehearsal: ['rehearsal.context', 'app/modules/room/core.ts'],
				mindscape: ['youth.referral', 'app/domain/bridge.ts'],
			};
			for (const [, name, card] of cards) {
				const id = card.match(/<code>([\w-]+\.[\w-]+)<\/code>/)?.[1];
				assert.ok(id, name);
				ids.add(id);
				const repo = 'https://github.com/fsiaonma/elpis-' + name + '/blob/main/';
				assert.ok(card.includes(repo + 'elpis.capabilities.json'));
				if (additions[name]) {
					const [capability, source] = additions[name];
					assert.equal(id, capability);
					assert.ok(card.includes(repo + source));
					assert.ok(card.includes(repo + (lang ? 'README.md#' : 'README.zh-CN.md#')));
				} else {
					const path = name === 'radar' ? 'business.html' : 'site/business.html';
					assert.ok(card.includes('https://fsiaonma.github.io/elpis-' + name + '/' + path));
				}
				assert.match(card, new RegExp('github.com/fsiaonma/elpis-' + name + '/blob/main/[^"]+\\.(ts|mjs)"'));
				assert.ok(card.includes(' → '));
			}
			assert.equal(ids.size, 12);
		});
	}
});
