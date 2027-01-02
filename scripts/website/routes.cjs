// Check the live router, including headings that have moved since DX-02/DX-05.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const run = require('./browser.cjs');
const base = require('../../sdd/part5-ai-engineering/website/anchors.json');
const history = fs.readFileSync(require.resolve('../../sdd/part5-ai-engineering/dx/dx-02-checks.md'),'utf8');
const legacy = [...history.matchAll(/\| [23]\.\d \| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \| 缺定位 \|/g)].map(m => m.slice(1));
assert.equal(legacy.length,14);

async function docs({base,legacy}) {
  const all = selector => [...document.querySelectorAll(selector)];
  const find = selector => document.querySelector(selector);
  const paths = Object.keys(window.DOCS_BUNDLE);
  const menu = all('.nav-link[data-path]').map(a => a.dataset.path);
  if (paths.length < 56 || paths.some(x => !menu.includes(x)) || menu.length !== paths.length ||
      Object.keys(base).some(x => !paths.includes(x))) throw Error('Route inventory');
  let scrolled;
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function(...args) {
    scrolled = this.id;
    return original.apply(this,args);
  };
  const route = async path => {
    scrolled = null;
    if (decodeURIComponent(location.hash)==='#'+path) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else await new Promise(done => {
      window.addEventListener('hashchange',done,{once:true});
      location.hash = path;
    });
  };
  const ids = {}, links = [];
  for (const path of paths) {
    await route(path);
    const nav = find('.nav-link.active');
    if (nav?.dataset.path !== path || !find('main h1')) throw Error('Wrong page '+path);
    if (document.documentElement.scrollWidth>innerWidth || find('main').getBoundingClientRect().right>innerWidth+1) {
      throw Error('Overflow '+path);
    }
    if (path !== 'index.md') {
      const body = find('#md');
      if (body.scrollWidth > body.clientWidth + 1) throw Error('Body overflow in '+path);
      for (const pre of all('#md pre:not(.prompt)')) {
        const button = pre.querySelector('.copy-btn');
        if (!button) continue;
        const code = pre.querySelector('code');
        if (button.getBoundingClientRect().bottom > code.getBoundingClientRect().top + 1) {
          throw Error('Copy control overlaps code in '+path);
        }
      }
      if (all('#md td, #md th').some(cell => cell.clientWidth < 80)) throw Error('Cramped table in '+path);
      if (innerWidth < 860 && all('.doc-pager a').some(a => a.offsetWidth < a.parentElement.clientWidth - 1)) {
        throw Error('Inconsistent pager widths in '+path);
      }
      const label = nav.closest('.nav-group').querySelector('summary').textContent;
      if (!find('.doc-breadcrumb')?.innerText.includes(label)) throw Error('Breadcrumb '+path);
      if (all('.doc-pager a').some(a => find('.nav-archive a[href="'+a.getAttribute('href')+'"]'))) throw Error('Archive in pager');
    }
    ids[path] = all('main [id]').map(el => el.id);
    if (new Set(ids[path]).size !== ids[path].length) throw Error('Duplicate ID '+path);
    for (const a of all('main a[href]')) {
      const href = decodeURIComponent(a.getAttribute('href'));
      if (!href.includes('.md') || href.startsWith('http')) continue;
      if (href.startsWith('#')) links.push([path,href.slice(1)]);
      else {
        const u = new URL(href,location.origin+'/'+path);
        links.push([path,u.pathname.slice(1)+decodeURIComponent(u.hash)]);
      }
    }
  }
  for (const [from,link] of links) {
    const [path,id] = link.split('#');
    if (!ids[path] || (id && !ids[path].includes(id))) throw Error(from+' → '+link);
  }
  let checks = 0;
  const check = async (from,path,id) => {
    await route(from);
    if (find('.nav-link.active')?.dataset.path !== path) throw Error('Redirect '+from);
    if (id) {
      const target = document.getElementById(id);
      const rect = target?.getBoundingClientRect();
      if (!rect || !target.getClientRects().length || scrolled !== id || rect.top>innerHeight ||
          rect.bottom < (innerWidth<=860 ? 57 : 0)) throw Error('Anchor '+from+' → '+id);
    }
    checks++;
  };
  const aliases = {
    '兼容-22-的外部适配器':'使用外部适配器','30-的能力模块':'业务能力模块',
    'elpis-30-新能力':'开发与维护工具','从-22-到-30':'按问题选择工具',
    '从-220-升级到-300':'从-300-或-220-升级到-311','从-300-或-220-升级到-310':'从-300-或-220-升级到-311',projectjdjs:'projectmainjs','五分钟跑通':'运行前的准备'};
  for (const [path,old] of Object.entries(base)) {
    if (path==='index.md') continue;
    for (const id of old) await check(path+'#'+id,path,aliases[id] || id);
  }
  await check('guide/codex-3.1.md#310--用-codex-创建和接手应用','guide/codex-3.1.md','用-codex-创建和接手应用');
  await check('guide/upgrade-3.0.md#从-300-或-220-升级到-310','guide/upgrade-3.0.md','从-300-或-220-升级到-311');
  await check('guide/codex-3.1.md#3-核对第一条测试','guide/codex-3.1.md','3-写自己的第一条业务规则');
  for (const [path,old,id] of legacy) {
    await check(path+'#'+old,path,aliases[id] || id);
    if (path==='changelog.md' && !find('.release-note a[href$="/blob/v3.0.0/CHANGELOG.md"]')) throw Error('Release source');
  }
  const relevant = base['index.md'].filter(id => !id.startsWith('plogo-') && id!=='hero-canvas');
  for (const id of [...relevant,'fig-maintenance','fig-core','hero-term-content','harness-integration']) {
    let path = 'guide/examples.md';
    if (id==='hero-term-content') path = 'guide/quick-start.md';
    if (id==='harness-integration' || id.startsWith('stock-')) path = 'guide/ai-maintenance.md';
    if (id.startsWith('fig-') || id==='maintenance-title') path = 'index.md';
    for (const prefix of ['index.md#','']) await check(prefix+id,path,['harness-integration','hero-term-content'].includes(id) ? null : id);
  }
  Element.prototype.scrollIntoView = original;
  return {pages:paths.length,links:links.length,anchors:checks};
}

async function historicViews() {
  let count = 0;
  for (const lang of ['zh','en']) {
    for (const version of ['before','after','unknown','missing','changed']) {
      for (const step of ['conclusion','code','rule','run','observe','review','compare']) {
        await new Promise(done => {
          window.addEventListener('hashchange',done,{once:true});
          location.hash = '/'+[lang,version,step].join('/');
        });
        const box = document.querySelector('#panel');
        if (!document.documentElement.lang.startsWith(lang) || box?.dataset.version!==version ||
            box.dataset.step!==step || !box.innerText.trim()) throw Error(location.hash);
        for (const el of document.querySelectorAll('.hx-version, .hx-version span, .hx-verdict, #panel')) {
          if (el.scrollWidth > el.clientWidth + 1) throw Error('Clipped '+el.className+' on '+location.hash);
        }
        const stepLink = document.querySelector('.hx-steps [aria-current]').getBoundingClientRect();
        if (stepLink.left < 0 || stepLink.right > innerWidth) throw Error('Step out of view '+location.hash);
        count++;
      }
    }
  }
  return count;
}

// Check embedded labels at the actual SVG viewBox size, independently of page zoom.
async function checkIllustrations(open, base, gallery) {
  const urls = await gallery.locator('picture').evaluateAll(pictures => pictures.flatMap(pic =>
    [pic.querySelector('img').src, new URL(pic.querySelector('source').srcset, document.baseURI).href]));
  assert.equal(new Set(urls).size, 28);
  const svg = await open();
  for (const url of urls) {
    assert.ok(url.startsWith(base+'assets/'));
    await svg.goto(url);
    const overflow = await svg.evaluate(async () => {
      await document.fonts.ready;
      const { width, height } = document.documentElement.viewBox.baseVal;
      return [...document.querySelectorAll('text')].filter(node => {
        const { x, y, width: w, height: h } = node.getBBox();
        return x < 0 || y < 0 || x + w > width || y + h > height;
      }).map(node => node.textContent);
    });
    assert.deepEqual(overflow, [], url);
  }
  await svg.close();
  console.log(urls.length, 'SVG label bounds');
}

// Keep the previous image decoded while the new source is still in flight.
async function checkDiagramResize(open, url, before, after) {
  const page = await open({viewport:{width:before,height:960}});
  const asset = url+'assets/architecture'+(after <= 700 ? '-compact' : '')+'.svg';
  let resume;
  const pending = new Promise(done => { resume = done; });
  await page.route(url+'assets/*.svg', async route => {
    const file = route.request().url().split('/').pop();
    if (file !== (before <= 700 ? 'architecture-compact.svg' : 'architecture.svg')) await pending;
    await route.fallback();
  });
  await page.goto(url+'#index.md#fig-architecture', {waitUntil:'domcontentloaded'});
  const image = page.locator('#fig-architecture img');
  await image.evaluate(img => img.decode());
  const request = page.waitForRequest(asset);
  await page.setViewportSize({width:after,height:960});
  await request;
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const waiting = await image.boundingBox();
  const collapsed = await page.locator('.gallery img').evaluateAll(images =>
    images.filter(img => !img.clientHeight).map(img => img.closest('figure').id));
  resume();
  assert.deepEqual(collapsed, [], 'unloaded diagrams must reserve space');
  await image.evaluate(img => img.decode());
  const ready = await image.boundingBox();
  assert.ok(Math.abs(waiting.height - ready.height) < 1, 'diagram moved on load '+before+' → '+after);
  await page.close();
}

run(async (open, url) => {
  const chapter = await open();
  await chapter.goto(url+'#guide/whats-new.md');
  await chapter.waitForSelector('#md h1');
  for (const width of [1622, 1440, 1024, 861]) {
    await chapter.setViewportSize({width,height:840});
    const [logo, search, group, article] = await chapter.evaluate(() =>
      ['.wordmark img','.side-search','.nav-group-title','.doc-card'].map(selector => {
        const {left, right} = document.querySelector(selector).getBoundingClientRect();
        return {left,right};
      }));
    for (const box of [search, group]) {
      assert.ok(Math.abs(logo.left - box.left) < 1, 'logo and sidebar at '+width+': '+logo.left+' vs '+box.left);
      assert.ok(box.right < article.left);
    }
  }
  await chapter.click('.nav-group-title');
  await chapter.locator('.nav-group-title').first().press('Enter');
  assert.ok(await chapter.locator('.nav-link[aria-current="page"]').isVisible());
  // Short viewports must still reach the end without a visible scrollbar.
  await chapter.setViewportSize({width:1440,height:480});
  for (const selector of ['.sidebar-nav', 'aside']) {
    if (selector === 'aside') await chapter.goto(url+'en/');
    const menu = chapter.locator(selector);
    await menu.hover();
    assert.equal(await menu.evaluate(el => getComputedStyle(el).scrollbarWidth), 'none', selector);
    const before = await chapter.evaluate(() => window.scrollY);
    await chapter.mouse.wheel(0, 3000);
    await chapter.waitForFunction(sel => {
      const el = document.querySelector(sel);
      return el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < 2;
    }, selector);
    assert.equal(await chapter.evaluate(() => window.scrollY), before);
  }
  await chapter.close();
  await checkDiagramResize(open, url, 1440, 390);
  await checkDiagramResize(open, url, 390, 1440);
  const p = await open();
  await p.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
  await p.goto(url+'#index.md');
  await p.waitForSelector('.hero');
  await p.evaluate(()=>document.fonts.ready);
  // The tablet sidebar narrows the article, but the lightbox still has the full viewport.
  await p.setViewportSize({width:861,height:900});
  await p.locator('#fig-loop img').scrollIntoViewIfNeeded();
  assert.ok(await p.locator('#fig-loop img').evaluate(async img => {
    await img.decode();
    return img.currentSrc.endsWith('agent-loop-compact.svg') && img.clientHeight > img.clientWidth;
  }), 'tablet diagram with sidebar');
  await p.click('#fig-loop [data-zoom]');
  assert.ok(await p.locator('#lb-img').evaluate(async img => {
    await img.decode();
    return img.currentSrc.endsWith('agent-loop.svg');
  }));
  await p.keyboard.press('Escape');
  for (const width of [1440,390,320]) {
    await p.setViewportSize({width,height:960});
    await p.goto(url+'#index.md#fig-runtime');
    await p.waitForSelector('#fig-runtime');
    const gallery = p.locator('.gallery');
    if (width === 1440) await checkIllustrations(open, url, gallery);
    const figures = gallery.locator('figure:visible');
    const ids = await figures.evaluateAll(items => items.map(item => item.id));
    assert.deepEqual(ids.slice(0, 4), ['fig-architecture','fig-maintenance','fig-core','fig-loop']);
    assert.deepEqual(ids.slice().sort(), [...base['index.md'].filter(id => id.startsWith('fig-')),
      'fig-maintenance','fig-core'].sort());
    assert.equal(await gallery.locator('nav, select').count(),0);
    const bounds = await gallery.boundingBox();
    let bottom = bounds.y;
    for (const figure of await figures.all()) {
      const box = await figure.boundingBox();
      const image = figure.locator('[data-zoom] img');
      const rect = await image.boundingBox();
      const ratio = await image.evaluate(img => {
        const source = img.closest('picture')?.querySelector('source');
        const selected = source && matchMedia(source.media).matches ? source : img;
        return selected.getAttribute('width') / selected.getAttribute('height');
      });
      assert.ok(box.y >= bottom && Math.abs(rect.width - bounds.width) < 1);
      assert.ok(Math.abs(rect.height - rect.width / ratio) < 1);
      assert.equal(await figure.locator('figcaption a[href]').first().isVisible(),true);
      bottom = box.y + box.height;
    }
    await gallery.locator('img').evaluateAll(images => Promise.all(images.map(async img => {
      img.loading = 'eager';
      await img.decode();
      const source = img.closest('picture').querySelector('source');
      const expected = matchMedia('(max-width: 700px)').matches ? source.srcset : img.src;
      if (!img.currentSrc.endsWith(expected)) throw Error('wrong diagram source '+img.currentSrc);
    })));
    await p.click('#fig-architecture [data-zoom]');
    for (const id of ids.slice(0, 3)) {
      const figure = p.locator('#'+id);
      const file = id.slice(4) + (width <= 700 ? '-compact' : '') + '.svg';
      assert.ok((await figure.locator('img').evaluate(img => img.currentSrc)).endsWith(file));
      assert.equal(await p.locator('#lb-doc').getAttribute('href'), await figure.locator('figcaption a').first().getAttribute('href'));
      assert.ok(await p.locator('#lb-img').evaluate(async (img, file) => {
        await img.decode();
        return img.currentSrc.endsWith(file) && img.getBoundingClientRect().width > 0;
      }, file));
      await p.keyboard.press('ArrowRight');
    }
    await p.keyboard.press('Escape');
    await p.click('#fig-runtime [data-zoom]');
    assert.equal(await p.locator('#lightbox.open #lb-title').innerText(),'AI 运行时分层');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#lightbox.open').count(),0);
    console.log(width,await p.evaluate(docs,{base,legacy}));
  }
  await p.setViewportSize({width:320,height:640});
  await p.click('#mobile-search-btn');
  await p.fill('#search-input','capability');
  await p.waitForSelector('.search-item-snippet');
  for (const viewport of [{width:320,height:640},{width:640,height:320}]) {
    await p.setViewportSize(viewport);
    assert.ok(await p.evaluate(() => {
      const results = document.querySelector('.search-results');
      return results.scrollWidth <= results.clientWidth && document.querySelector('.search-panel').getBoundingClientRect().bottom <= innerHeight;
    }), 'search results '+viewport.width);
  }
  await p.click('.search-close');
  assert.ok(await p.locator('#search-modal').isHidden());
  await p.setViewportSize({width:320,height:640});
  await p.goto(url+'read/');
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('table td')].every(cell => cell.clientWidth >= 80)), 'reader column width');
  await p.click('a[href="#index.md#fig-architecture"]');
  for (const name of ['architecture','maintenance','core']) {
    const graphic = p.locator('[id="index.md#fig-'+name+'"] + picture img');
    await graphic.scrollIntoViewIfNeeded();
    assert.ok(await graphic.evaluate(async (img, name) => {
      await img.decode();
      return img.currentSrc.endsWith('/assets/'+name+'-compact.svg') && img.width <= innerWidth;
    }, name), 'static reader '+name);
  }
  await p.goto(url+'en/');
  const chapters = await p.locator('#chapters a').evaluateAll(links => links.map(a => a.hash));
  for (const hash of chapters) {
    await p.goto(url+'en/'+hash);
    await p.locator('#chapters a[aria-current][href="'+hash+'"]').waitFor();
    const issues = await p.evaluate(() => {
      const bad = [];
      const link = document.querySelector('#chapters a[aria-current]');
      const bounds = link.parentElement.getBoundingClientRect();
      const active = link.getBoundingClientRect();
      if (active.left < bounds.left-1 || active.right > bounds.right+1) bad.push('chapter out of view');
      for (const pre of document.querySelectorAll('article:not([hidden]) pre')) {
        const copy = pre.querySelector('button');
        pre.scrollLeft = pre.scrollWidth;
        if (copy.getBoundingClientRect().left < pre.getBoundingClientRect().left) bad.push('copy scrolled away');
      }
      if (document.documentElement.scrollWidth > innerWidth) bad.push('overflow');
      return bad;
    });
    assert.deepEqual(issues, [], hash+' '+issues.join(', '));
  }
  console.log('Mobile search, static reader and', chapters.length, 'English chapters');
  await p.goto(url+'harness/index.html#/zh');
  await p.waitForSelector('#panel');
  assert.equal(await p.evaluate(historicViews),70);
  console.log('70 historical views');
});
