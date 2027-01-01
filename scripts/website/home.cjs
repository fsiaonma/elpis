const assert = require('node:assert/strict');
const run = require('./browser.cjs');

async function navigation(page, active) {
  const bar = page.locator('.site-nav');
  assert.equal(await bar.count(), 1);
  assert.ok(await bar.isVisible(), 'missing site navigation on '+active);
  assert.deepEqual(await bar.locator('nav a[aria-current="page"]').allTextContents(), [active]);
  return bar.locator('a').evaluateAll(links => links.map(link => {
    const {x,y,width,height} = link.getBoundingClientRect();
    return [link.textContent.trim(),x,y,width,height];
  }));
}

// Hold one response until after the browser has had an opportunity to paint.
async function firstPaint(open, base, asset, width) {
  const p = await open({viewport:{width,height:900}});
  const held = Promise.withResolvers();
  const pattern = base + asset + '?*';
  await p.route(pattern, async route => {
    await held.promise;
    await route.fallback();
  });
  const request = p.waitForRequest(pattern);
  try {
    if (width === 390) {
      await p.goto(base);
      await p.click('.site-nav a[href="#index.md"]');
    } else {
      await p.goto(base+'index.html#index.md#fig-runtime', {waitUntil:'commit'});
    }
    await request;
    await p.waitForSelector('#guide-shell', {state:'attached'});
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await navigation(p,'文档');
    assert.ok(await p.locator('.cosmos').isHidden(), asset+' pending: exposed homepage');
    assert.ok(await p.locator('#guide-shell').isHidden(), asset+' pending: exposed guide');
    assert.ok(await p.locator('#loading-guide a[href*="read/"]').isVisible(), asset+' pending: no reader link');
    if (width === 390) {
      await p.goBack({waitUntil:'commit'});
      await p.waitForSelector('.cosmos');
      assert.ok(await p.locator('#loading-guide').isHidden());
    }
  } finally {
    held.resolve();
  }
  if (width === 390) {
    await p.locator('.intro .preview-link').click();
    await p.waitForSelector('#md h1');
    assert.match(await p.innerText('#md'),/Hello, Mina/);
  } else {
    await p.waitForSelector('#fig-runtime');
    const text = await p.locator('.hero h1').evaluate(el => getComputedStyle(el).color);
    assert.notEqual(text, 'rgb(0, 0, 0)', 'dark text on dark overview');
    const box = await p.locator('#fig-runtime').boundingBox();
    const header = await p.locator('.site-nav').boundingBox();
    assert.ok(box.y >= header.height && box.y < header.height + 35, 'initial diagram position '+box.y);
  }
  assert.ok(await p.locator('#loading-guide').isHidden());
  await p.close();
  console.log(width, 'delayed',asset,'OK');
}

run(async (open,base) => {
  for (const lang of ['', 'en/home/']) {
    const page = await open();
    const repo = 'https://github.com/fsiaonma/elpis';
    await page.context().route(repo, route => route.fulfill({contentType:'text/html',body:'GitHub'}));
    await page.goto(base + lang);
    const source = page.url();
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.locator('.site-nav [aria-label="GitHub"]').click(),
    ]);
    await popup.waitForLoadState();
    assert.equal(popup.url(), repo);
    assert.equal(await popup.evaluate(() => window.opener), null);
    assert.equal(page.url(), source);
    await popup.close();
    await page.close();
  }

  await firstPaint(open,base,'site/site.js',1728);
  await firstPaint(open,base,'styles.css',1728);
  await firstPaint(open,base,'styles.css',390);
  await firstPaint(open,base,'docs.bundle.js',390);
  await firstPaint(open,base,'app.js',1440);
  const failed = await open();
  await failed.route(base+'styles.css?*', route => route.abort());
  await failed.goto(base+'#index.md');
  await failed.waitForSelector('#loading-guide a[href*="read/"]');
  assert.match(await failed.innerText('#loading-guide [role=status]'), /加载失败/);
  await navigation(failed,'文档');
  assert.ok(await failed.locator('#guide-shell').isHidden());
  await failed.locator('#loading-guide a[href*="read/"]').click();
  await failed.waitForSelector('article');
  await navigation(failed,'文档');
  await failed.close();
  for (const width of [1440,390]) {
    const p = await open({viewport:{width,height:900}, reducedMotion:'no-preference'});
    const resources = new Set();
    p.on('request',request => resources.add(request.url()));
    await p.goto(base);
    // CI 的软件渲染可能在首帧和首次交互时超过普通 DOM 操作的等待时间。
    const firstFrame = {timeout:45000};
    await p.waitForSelector('[data-sky]:visible', firstFrame);
    await p.click('[data-pause]', firstFrame);
    assert.equal(await p.locator('[data-pause]').getAttribute('aria-label'), '播放星空');
    const focusX = await p.locator('[data-sky]').evaluate(canvas => {
      const gl = canvas.getContext('webgl2');
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      return gl.getUniform(program, gl.getUniformLocation(program, 'focus'))[0];
    });
    // Allow the opening camera drift around the desktop and portrait anchors.
    assert.ok(Math.abs(focusX - (width === 390 ? .643 : .75)) < .02, width+' sky focus '+focusX);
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
        if (img.naturalWidth !== 800 || img.naturalHeight !== 500 || getComputedStyle(img).transform !== 'none') throw Error(img.src);
      }
      return cards.map(a => a.href);
    });
    assert.equal(new Set(links).size, 12);
    await p.click('.showcase .section-head a');
    assert.deepEqual(await p.locator('.app-card').evaluateAll(cards=>cards.map(a=>a.href)),links);
    await p.click('#elpis-lens .detail-links a');
    await p.reload();
    await p.waitForSelector('#elpis-lens:target');
    await p.click('.site-tools a:first-child');
    await p.waitForSelector('html[lang="en"] .collection');
    await p.click('.wordmark');
    await p.waitForSelector('html[lang="en"] .cosmos');
    const english = await navigation(p,'Home');
    // The English home starts a fresh canvas. Its first interaction also waits for WebGL.
    await p.locator('.intro .preview-link').click(firstFrame);
    await p.waitForSelector('article[id="guide/quick-start.md"]:visible');
    assert.deepEqual(await navigation(p,'Docs'),english);
    assert.equal(await p.locator('#chapters a').count(),16);
    await p.click('#language');
    await p.waitForSelector('#md h1');
    assert.match(await p.innerText('#md'),/Hello, Mina/);
    assert.equal(await p.locator('.site-tools [lang]').getAttribute('href'),'./en/index.html#guide/quick-start.md');
    const chapter = await navigation(p,'文档');
    const heading = p.locator('#md h2[id]').first();
    const id = await heading.getAttribute('id');
    await p.goto(base+'index.html#guide/quick-start.md#'+id);
    await p.waitForFunction(id => {
      const top = document.getElementById(id)?.getBoundingClientRect().top;
      const bottom = Math.max(...['.site-nav','.topbar'].map(s=>document.querySelector(s).getBoundingClientRect().bottom));
      return top >= bottom && top < bottom + 32;
    },id);
    assert.deepEqual(await navigation(p,'文档'),chapter);
    if (width === 390) {
      await p.click('#menu-btn');
      await p.waitForSelector('.nav-open .sidebar');
      await p.keyboard.press('Escape');
      assert.equal(await p.getAttribute('#menu-btn','aria-expanded'),'false');
      await p.click('#menu-btn');
      assert.ok(await p.isVisible('#close-menu-btn'));
      await p.click('#close-menu-btn');
      assert.equal(await p.getAttribute('#menu-btn','aria-expanded'),'false');
      assert.equal(await p.evaluate(() => document.activeElement.id),'menu-btn');
    }
    await p.click(width===390 ? '#mobile-search-btn' : '#side-search-btn');
    await p.fill('#search-input','RepoMap');
    await p.locator('.search-item[href="#guide/repomap.md"]').first().click();
    await p.waitForSelector('.nav-link.active[data-path="guide/repomap.md"]',{state:'attached'});
    await p.goBack();
    await p.waitForSelector('.nav-link.active[data-path="guide/quick-start.md"]',{state:'attached'});
    await p.click('.site-nav .wordmark');
    await p.waitForSelector('.cosmos');
    const home = await navigation(p,'首页');
    // Returning via the wordmark creates a new canvas on the Chinese home too.
    await p.locator('.site-nav a[href="#index.md"]').click(firstFrame);
    await p.waitForSelector('.hero');
    assert.deepEqual(await navigation(p,'文档'),home);
    await p.goBack();
    await p.waitForSelector('.cosmos');
    assert.deepEqual(await navigation(p,'首页'),home);
    await p.goForward();
    await p.waitForSelector('.hero');
    assert.deepEqual(await navigation(p,'文档'),home);
    await p.locator('.site-nav nav a').last().click();
    await p.waitForSelector('.collection');
    assert.deepEqual(await navigation(p,'Applications'),home);
    await p.locator('.site-nav nav').getByText('文档',{exact:true}).click();
    await p.waitForSelector('.hero');
    assert.deepEqual(await navigation(p,'文档'),home);
    await p.close();
    console.log(width,'home, gallery, language, docs, search and history OK');
  }
});
