const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open, base) => {
  const page = await open({ javaScriptEnabled: false });
  for (const lang of ['', 'en/']) {
    await page.goto(base + lang + 'applications/');
    const panels = page.locator('.architecture');
    assert.equal(await panels.count(), 8);
    for (const panel of await panels.all()) {
      await panel.locator('summary').press('Enter');
      assert.equal(await panel.locator('a:visible').count(), 3);
    }
    for (const width of [320, 390, 761, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), lang + width);
    }
  }
  await page.close();
  console.log('16 architecture summaries, 48 links, keyboard and no scripts');
});
