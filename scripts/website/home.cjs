const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open,base) => {
  for (const width of [1440,390]) {
    const p = await open({viewport:{width,height:900}, reducedMotion:'no-preference'});
    const resources = new Set();
    p.on('request',request => resources.add(request.url()));
    await p.goto(base);
    await p.waitForSelector('[data-sky]:visible');
    await p.click('[data-pause]');
    assert.ok(![...resources].some(url => /docs\.bundle|marked-|highlight\.min|fonts\.google/.test(url)));
    assert.ok(await p.evaluate(() => !window.DOCS_BUNDLE && document.querySelector('#guide-shell').hidden));
    const timing = await p.evaluate(() => ({
      load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
      paint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0),
      pixels: document.querySelector('canvas').width * document.querySelector('canvas').height
    }));
    assert.ok(timing.pixels <= (width===390 ? 380000 : 1620000));
    console.log(width,'ms and canvas pixels',timing);
    await p.click('.go a[href="#applications"]');
    await p.locator('.app-grid').scrollIntoViewIfNeeded();
    const links = await p.locator('.app-card').evaluateAll(async cards => {
      for (const card of cards) {
        const img = card.querySelector('img');
        img.loading='eager';
        await img.decode();
        if (img.naturalWidth !== 800) throw Error(img.src);
      }
      return cards.map(a => a.href);
    });
    assert.equal(new Set(links).size,8);
    await p.click('.section-head a');
    assert.deepEqual(await p.locator('.app-card').evaluateAll(cards=>cards.map(a=>a.href)),links);
    await p.click('#elpis-lens .detail-links a');
    await p.reload();
    await p.waitForSelector('#elpis-lens:target');
    await p.click('.site-tools a:first-child');
    await p.waitForSelector('html[lang="en"] .collection');
    await p.click('.wordmark');
    await p.waitForSelector('html[lang="en"] .cosmos');
    await p.locator('.go a').first().click();
    await p.waitForSelector('article[id="guide/quick-start.md"]:visible');
    assert.equal(await p.locator('#chapters a').count(),14);
    await p.click('#language');
    await p.waitForSelector('#md h1');
    assert.match(await p.innerText('#md'),/Hello, Mina/);
    await p.click(width===390 ? '#mobile-search-btn' : '#side-search-btn');
    await p.fill('#search-input','RepoMap');
    await p.locator('.search-item[href="#guide/repomap.md"]').first().click();
    await p.waitForSelector('.nav-link.active[data-path="guide/repomap.md"]',{state:'attached'});
    await p.goBack();
    await p.waitForSelector('.nav-link.active[data-path="guide/quick-start.md"]',{state:'attached'});
    await p.click(width===390 ? '.topbar-brand' : '.brand');
    await p.waitForSelector('.cosmos');
    await p.locator('.site-nav a[href="#index.md"]').click();
    await p.waitForSelector('.hero');
    await p.goBack();
    await p.waitForSelector('.cosmos');
    await p.goForward();
    await p.waitForSelector('.hero');
    await p.close();
    console.log(width,'home, gallery, language, docs, search and history OK');
  }
});
