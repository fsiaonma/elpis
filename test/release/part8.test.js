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
