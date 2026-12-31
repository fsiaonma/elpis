const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open, base) => {
  const page = await open({ javaScriptEnabled: false });
  for (const lang of ['', 'en/']) {
    await page.goto(base + lang + 'applications/');
    assert.equal(await page.locator('.app-card[href^="https://fsiaonma.github.io/elpis-"][target="_blank"]').count(), 12);
    const panels = page.locator('.architecture');
    assert.equal(await panels.count(), 12);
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
  console.log('24 architecture summaries, 72 links, keyboard and no scripts');

  const viewer = await open();
  // Exercise iframe navigation without depending on external sites in CI.
  await viewer.route('https://fsiaonma.github.io/elpis-*/**', route =>
    route.fulfill({ contentType: 'text/html', body: '<button>Demo</button>' }));
  for (const path of ['', 'en/home/', 'applications/', 'en/applications/']) {
    const width = path.startsWith('en/') ? 320 : 1440;
    await viewer.setViewportSize({ width, height: 800 });
    await viewer.goto(base + path);
    await viewer.evaluate(() => document.fonts.ready);
    for (const viewport of [320, 390, 600, 601, 760, 761, 1024, 1190, 1191, 1200, 1280, 1440, 1524, 1920]) {
      await viewer.setViewportSize({ width: viewport, height: 800 });
      const collection = path.includes('applications/');
      const columns = await viewer.locator('.app-grid').evaluate(grid =>
        [...grid.children].filter(card => card.offsetTop === grid.firstElementChild.offsetTop).length);
      if (viewport >= 1200) assert.equal(columns, collection ? 3 : 6, path + ' at ' + viewport);
      if (viewport <= 390) assert.equal(columns, 1);
      const lines = collection ? 1 : 2;
      const wrapped = await viewer.locator('.app-card .purpose').evaluateAll((items, lines) => items
        .filter(item => {
          const range = document.createRange();
          range.selectNodeContents(item);
          const text = range.getBoundingClientRect();
          const style = getComputedStyle(item);
          const available = item.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          return text.height > lines * parseFloat(style.lineHeight) + 1 || text.width > available + 1;
        })
        .map(item => item.innerText), lines);
      assert.deepEqual(wrapped, [], `${path || '/'} at ${viewport}px: ${wrapped.join(' / ')}`);
    }
    await viewer.setViewportSize({ width, height: 800 });
    const dialog = viewer.getByRole('dialog');
    const frame = viewer.locator('.app-viewer iframe');
    assert.equal(await frame.count(), 0);
    const cards = await viewer.locator('.app-card').all();
    assert.equal(cards.length, 12);
    for (const [i, card] of cards.entries()) {
      const name = await card.locator('h3').innerText();
      const demo = await card.getAttribute('data-demo');
      await card.scrollIntoViewIfNeeded();
      const y = await viewer.evaluate(() => scrollY);
      if (i % 2) await card.press('Enter');
      else await card.click();
      await dialog.waitFor();
      assert.deepEqual(await dialog.boundingBox(), { x: 0, y: 0, width, height: 800 });
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
      assert.equal(await dialog.getByRole('link', { name }).getAttribute('href'), await card.getAttribute('href'));
      assert.equal(await dialog.locator('a[data-open][target="_blank"]').getAttribute('href'), demo);
      assert.equal(await frame.getAttribute('title'), name);
      await frame.waitFor({ state: 'visible' });
      const rect = await frame.boundingBox();
      assert.ok(rect.width === width && rect.height >= 740 && rect.y + rect.height === 800);
      const button = viewer.frameLocator('.app-viewer iframe').getByRole('button');
      assert.equal(await button.evaluate(() => location.href), demo);
      if (i === 0) {
        // On Pages, the demos share the parent origin. Test Escape after
        // navigating inside the frame, with keyboard focus in the demo.
        await frame.evaluate(el => { el.srcdoc = '<button>Next page</button><dialog>Demo settings</dialog>'; });
        const next = viewer.frameLocator('.app-viewer iframe').getByText('Next page');
        await next.click();
        await next.evaluate(el => el.nextElementSibling.showModal());
        await viewer.keyboard.press('Escape');
        await viewer.frameLocator('.app-viewer iframe').getByRole('dialog').waitFor({ state: 'hidden' });
        await next.press('Escape');
      } else if (i % 2) {
        assert.ok(await dialog.getByRole('button').evaluate(el => el === document.activeElement));
        await viewer.keyboard.press('Escape');
      } else {
        await button.click();
        await dialog.getByRole('button').click();
      }
      await frame.waitFor({ state: 'detached' });
      assert.ok(await card.evaluate(el => document.activeElement === el));
      assert.equal(await viewer.evaluate(() => scrollY), y);
      assert.equal(viewer.url(), base + path);
    }
  }
  await viewer.close();
  console.log('48 full-screen demos, external links, Escape, close, scroll and focus restoration');
});
