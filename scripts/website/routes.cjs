// Check the live router, including headings that have moved since DX-02/DX-05.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const run = require('./browser.cjs');
const base = require('../../sdd/part7-website/anchors.json');
const history = fs.readFileSync(require.resolve('../../sdd/part6-dx/dx-02-checks.md'),'utf8');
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
          rect.bottom < (innerWidth===390 ? 57 : 0)) throw Error('Anchor '+from+' → '+id);
    }
    checks++;
  };
  const aliases = {projectjdjs:'projectmainjs','五分钟跑通':'运行前的准备'};
  for (const [path,old] of Object.entries(base)) {
    if (path==='index.md') continue;
    for (const id of old) await check(path+'#'+id,path,aliases[id] || id);
  }
  for (const [path,old,id] of legacy) {
    await check(path+'#'+old,path,id);
    if (path==='changelog.md' && !find('.release-note a[href$="/blob/v3.0.0/CHANGELOG.md"]')) throw Error('Release source');
  }
  const relevant = base['index.md'].filter(id => !id.startsWith('plogo-') && id!=='hero-canvas');
  for (const id of [...relevant,'hero-term-content','harness-integration']) {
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
        count++;
      }
    }
  }
  return count;
}

run(async (open, url) => {
  const p = await open();
  await p.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
  await p.goto(url+'#index.md');
  await p.waitForSelector('.hero');
  await p.evaluate(()=>document.fonts.ready);
  for (const width of [1440,390]) {
    await p.setViewportSize({width,height:960});
    console.log(width,await p.evaluate(docs,{base,legacy}));
  }
  await p.goto(url+'harness/index.html#/zh');
  await p.waitForSelector('#panel');
  assert.equal(await p.evaluate(historicViews),70);
  console.log('70 historical views');
});
