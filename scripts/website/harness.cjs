const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open, base) => {
  const page = await open({ javaScriptEnabled: false });
  for (const en of [false, true]) {
    const root = base + (en ? 'en/' : '');
    for (const url of [en ? root+'home/' : root, root+'applications/']) {
      await page.goto(url);
      for (const width of [320, 561, 760, 1440]) {
        await page.setViewportSize({ width, height: 840 });
        const links = page.locator('.site-nav nav a:visible');
        assert.deepEqual(await links.allTextContents(), en ? ['Home', 'Docs', 'Applications'] : ['首页', '文档', 'Applications']);
      }
    }
    await page.goto(root+'harness-lab/');
    await page.waitForURL(root+(en ? '' : 'read/')+'index.html#guide/ai-maintenance.md');
    assert.equal(await page.locator('html').getAttribute('lang'), en ? 'en' : 'zh-CN');
    assert.ok(await page.locator('article:target').isVisible());
  }
  console.log('Bilingual navigation and retired Harness links without JS');
});
