const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.resolve(__dirname, '../../docs', name), 'utf8');

it('WEB-01 文档覆盖既有路由与历史链接基线', () => {
	const old = require('../../sdd/part7-website/anchors.json');
	const routes = [...read('app.js').matchAll(/path: '([^']+\.md)'/g)].map(m => m[1]);
	assert.ok(new Set(routes).size >= 56);
	assert.ok(Object.keys(old).length >= 50);
	for (const file of Object.keys(old)) assert.ok(routes.includes(file), file);
	for (const file of ['index.md', 'guide/quick-start.md', 'guide/collaboration.md']) assert.ok(routes.includes(file));
});

it('WEB-02 星空独立于 GENESIS 其他场景，不接管滚动与音频', () => {
	const sky = read('site/sky.js');
	for (const term of ['webgl2', 'nebula', 'particleVertex', 'cancelAnimationFrame', 'IntersectionObserver']) assert.ok(sky.includes(term));
	assert.doesNotMatch(sky, /AudioContext|touchmove|wheel|https?:|fetch\(/);
	assert.ok(Buffer.byteLength(sky) < 24000);
});
