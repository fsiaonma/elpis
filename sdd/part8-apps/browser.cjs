// Local invocation from a clean, built application. --live uses the public site only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const [id, folder] = process.argv.slice(2);
const live = folder === '--live';

async function check() {
  const row = require('./apps.json').find(app => app.id === id);
  assert.ok(row);
  const prefix = '/elpis-' + id + '/';
  const origin = live ? 'https://fsiaonma.github.io' : 'http://localhost';
  const root = origin + prefix;
  const dir = live ? null : fs.realpathSync(folder);
  const browser = await chromium.launch({ channel:'chrome', args:['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ reducedMotion:'reduce', viewport:{width:1366,height:900} });
    page.setDefaultTimeout(live ? 30000 : 12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', res => {
      if (res.url().startsWith(root) && res.status() >= 400 && ['document','script','stylesheet'].includes(res.request().resourceType())) {
        errors.push(res.status() + ' ' + res.url());
      }
    });
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== 'GET' || !url.href.startsWith(root)) return route.abort();
      if (live) return route.continue();
      const name = decodeURIComponent(url.pathname.slice(prefix.length));
      const file = path.resolve(dir, name + (!name || name.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || !fs.realpathSync(file).startsWith(dir + path.sep)) {
        return route.fulfill({ status:404, body:'Missing static file' });
      }
      await route.fulfill({path:file});
    });
    assert.ok((await page.goto(root)).ok());
    const link = page.locator('a[href$="business.html"]:visible').first();
    await link.click();
    assert.equal(page.url(), root + (id === 'radar' ? '' : 'site/') + 'business.html');
    assert.match(await page.locator('.key').innerText(), /Elpis 3\.0\.0/);
    assert.ok((await page.locator('.key').innerText()).includes(row.capability));
    assert.ok((await page.locator('pre').last().innerText()).includes('verify:business'));
    for (const width of [320,390,761,1366]) {
      await page.setViewportSize({ width, height:840 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + width);
    }
    await page.locator('nav a').last().click();
    await page.waitForFunction(() => document.body.innerText.trim().length > 45);
    assert.ok(page.url().startsWith(root + row.example), page.url());
    assert.deepEqual(errors, []);
    console.log('BROWSER OK', id, row.capability, page.url(), await page.title());
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode=1; });
