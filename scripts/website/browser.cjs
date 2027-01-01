const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { resolve, sep } = require('node:path');
const { homepage } = require('../../package.json');
const live = process.argv.includes('--live');
const base = live ? homepage : 'http://localhost/elpis/';
const root = resolve(__dirname, '../../docs');

async function run(test) {
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  const errors = [];
  console.log(browser.version(), live ? homepage : 'local docs/');
  async function open(options = {}) {
    const p = await browser.newPage({viewport:{width:1440,height:940}, reducedMotion:'reduce', ...options});
    p.setDefaultTimeout(live ? 30000 : 9000);
    p.on('pageerror', e => errors.push(e.message));
    p.on('response', r => {
      if (r.url().startsWith(base) && r.status() >= 400) errors.push([r.status(),r.url()]);
    });
    if (!live) {
      // Recreate the Pages subpath without a server or a network dependency.
      // Include the initial request when a lesson opens its source in a new tab.
      await p.context().route('**/*', async route => {
        const url = route.request().url();
        if (!url.startsWith(base)) return route.abort();
        const path = decodeURIComponent(new URL(url).pathname.slice('/elpis/'.length));
        const file = resolve(root,path + (!path || path.endsWith('/') ? 'index.html' : ''));
        if (!file.startsWith(root+sep)) return route.abort();
        await route.fulfill({path:file});
      });
    }
    return p;
  }
  try {
    await test(open, base);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

module.exports = test => run(test).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
