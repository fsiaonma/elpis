const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open, base) => {
  const page = await open({ javaScriptEnabled: false });
  await page.goto(base);
  await page.locator('.site-nav a', { hasText: 'Harness' }).click();
  for (const lang of ['zh-CN', 'en']) {
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    for (const width of [320, 390, 761, 1024, 1440]) {
      await page.setViewportSize({ width, height: 840 });
      for (const id of ['denied', 'fixed', 'wrong']) {
        await page.locator('label[for="' + id + '"]').click();
        assert.equal(await page.locator('.verdict:visible').getAttribute('data-case'), id);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), lang + width + id);
      }
    }
    assert.equal(await page.locator('.method summary').count(), 5);
    await page.locator('.method summary').last().click();
    assert.match(await page.locator('.method details').last().innerText(), /Docker/);
    assert.ok((await page.locator('a[data-legacy]').getAttribute('href')).endsWith('/after/compare'));
    await page.locator('.site-tools a').first().click();
  }
  await page.close();
  console.log('Harness, two languages, 30 case layouts without JS');
});
