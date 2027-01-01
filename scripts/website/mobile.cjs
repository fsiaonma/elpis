const assert = require('node:assert/strict');
const run = require('./browser.cjs');

// The Chinese guide loads its own stylesheet on first visit and keeps it on Back.
async function checkHomepage(p, view) {
  const issues = await p.evaluate(() => {
    const errors = [];
    const center = rect => rect.top + rect.height / 2;
    const range = document.createRange();
    const heading = document.querySelector('.intro h1');
    range.selectNodeContents(heading);
    if (range.getClientRects().length !== 1 || range.getBoundingClientRect().right > heading.parentElement.getBoundingClientRect().right + 1) {
      errors.push('homepage title wraps or overflows');
    }
    for (const el of document.querySelectorAll('.go a, .layer-list a > span')) {
      const box = el.getBoundingClientRect();
      const label = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      range.selectNodeContents(label);
      if (Math.abs(center(range.getBoundingClientRect()) - center(box)) > 3) errors.push(el.textContent+' label');
      const icon = el.querySelector('svg');
      if (icon?.getClientRects().length && Math.abs(center(icon.getBoundingClientRect()) - center(box)) > 1) errors.push(el.textContent+' icon');
    }
    for (const title of document.querySelectorAll('.showcase h3')) {
      if (title.offsetHeight > parseFloat(getComputedStyle(title).lineHeight) + 1) errors.push(title.textContent+' wraps');
    }
    const tools = document.querySelector('.framework-tools');
    const links = tools.querySelectorAll('a');
    if (links.length !== 5 || [...links].some(a => parseFloat(getComputedStyle(a).borderTopWidth))) errors.push('tool dividers');
    if (innerWidth >= 1024) {
      const y = center(tools.querySelector('strong').getBoundingClientRect());
      if ([...links].some(a => Math.abs(center(a.getBoundingClientRect()) - y) > 1)) errors.push('tool alignment');
      const copy = document.querySelector('.start p');
      if (document.documentElement.lang === 'zh-CN' && copy.offsetHeight > parseFloat(getComputedStyle(copy).lineHeight) + 1) {
        errors.push('wrapped desktop call to action');
      }
    }
    return errors;
  });
  assert.deepEqual(issues, [], view+' '+p.viewportSize().width+' '+issues.join(', '));
}

run(async (open, base) => {
  const phone = {viewport:{width:390,height:844}};
  const plain = await open({...phone,javaScriptEnabled:false});
  await plain.goto(base);
  assert.equal(await plain.locator('.app-card:visible').count(), 12);
  await plain.locator('.intro .preview-link').click();
  await plain.waitForURL(base+'read/index.html#guide/quick-start.md');
  assert.equal(await plain.locator('article').count(),18);
  assert.match(await plain.locator('article:target').innerText(),/Hello, Mina/);
  await plain.goto(base+'en/home/');
  await plain.locator('.intro .preview-link').click();
  assert.equal(await plain.locator('article:visible').count(),16);
  await plain.close();
  console.log('Static guides 18 + 16');

  const p = await open();
  await p.goto(base);
  await p.locator('.intro .preview-link').press('Enter');
  await p.waitForSelector('#md h1');
  await p.goBack();
  await p.waitForSelector('.cosmos');
  await checkHomepage(p, 'Back from guide');
  await p.setViewportSize(phone.viewport);
  await checkHomepage(p, 'Back from guide');
  const widths = [320,360,375,390,480,481,560,561,600,601,760,761,820,860,861,1024,1190,1191,1200,1280,1440,1687,1720,1728,1920,2560];
  const margins = new Map();
  const expectedMargins = new Map([[390,21.45],[1200,84],[1440,120],[1720,162],[1920,192],[2560,256]]);
  const views = ['', 'applications/', 'en/home/', 'en/applications/'];
  for (const view of views) {
    await p.goto(base+view);
    assert.equal(await p.locator('.app-card:visible').count(), 12);
    assert.equal(await p.locator('canvas:visible').count(),0);
    for (const width of widths) {
      await p.setViewportSize({width,height:844});
      const edges = await p.evaluate(() => {
        const selectors = '.site-nav, .intro, .showcase, .workflow, .layers, .collection main, .app-grid, footer.wrap';
        return [...document.querySelectorAll(selectors)].map(el => {
          const { left, right } = el.getBoundingClientRect();
          return [left, document.documentElement.clientWidth - right];
        });
      });
      const margin = edges[0][0];
      if (!margins.has(width)) margins.set(width, margin);
      assert.ok(edges.flat().every(x => Math.abs(x - margins.get(width)) < 1),
        view+' '+width+' expected margin '+margins.get(width)+' got '+JSON.stringify(edges));
      if (expectedMargins.has(width)) {
        assert.ok(Math.abs(margin - expectedMargins.get(width)) < 1, view+' '+width+' margin '+margin);
      }
      const bad = await p.evaluate(() => {
        const elements = document.querySelectorAll('.site-nav a,.motto,.pitch,.go a,.app-card,.section-head a,.command,.receipt');
        return [...elements].filter(e => {
          const bounds=e.getBoundingClientRect();
          return bounds.right>innerWidth+1 || bounds.left < -1 || e.scrollWidth > e.clientWidth+1;
        }).map(e => e.className || e.textContent);
      });
      assert.deepEqual(bad,[],view+' '+width+' '+bad.join(' '));
      if (view === '' || view === 'en/home/') {
        await checkHomepage(p, view);
        const hierarchy = await p.locator('.pitch').evaluate(el => {
          const description = el.nextElementSibling;
          const title = getComputedStyle(el), body = getComputedStyle(description);
          return description.matches('.motto') && el.getBoundingClientRect().bottom < description.getBoundingClientRect().top &&
            parseFloat(title.fontSize) > parseFloat(body.fontSize) && Number(title.fontWeight) > Number(body.fontWeight) &&
            title.color !== body.color;
        });
        assert.ok(hierarchy,view+' '+width+' subtitle before description');
        const { lines, fits } = await p.locator('.motto').evaluate(el => {
          // Mobile fonts vary. Only wrap the Chinese text if both clauses cannot fit.
          const textWidth = [...el.children].reduce((sum, part) => sum + part.getBoundingClientRect().width, 0);
          return {
            lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
            fits: textWidth <= el.parentElement.getBoundingClientRect().width
          };
        });
        const singleLine = view === '' && (width >= 600 || fits);
        assert.equal(lines,singleLine ? 1 : 2,view+' '+width+' motto');
        const highlighted = await p.locator('.pitch strong').evaluate(el =>
          el.getClientRects().length === 1 && getComputedStyle(el).color !== getComputedStyle(el.parentElement).color);
        assert.ok(highlighted, view+' '+width+' slogan highlight');
      }
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), view+' '+width);
    }
  }
  await p.close();
  console.log(views.length * widths.length, 'responsive layouts, reduced motion and keyboard');

  for (const mode of ['missing','shader','motion']) {
    const sky = await open({...phone,reducedMotion:'no-preference'});
    if (mode === 'motion') sky.setDefaultTimeout(45000);
    await sky.addInitScript(mode => {
      window.framesDrawn = 0;
      if (mode === 'missing') {
        HTMLCanvasElement.prototype.getContext=()=>null;
        return;
      }
      const gl = WebGL2RenderingContext.prototype;
      if (mode === 'shader') gl.getShaderParameter=()=>false;
      const draw = gl.drawArrays;
      gl.drawArrays=function(...args) {
        if (args[0]===this.TRIANGLES) {
          const program = this.getParameter(this.CURRENT_PROGRAM);
          window.flight = this.getUniform(program, this.getUniformLocation(program,'flight'));
          if (!window.framesDrawn) window.firstSecond = window.flight;
          window.framesDrawn++;
        } else if (args[0]===this.POINTS) {
          window.particles = args[2];
        }
        return draw.apply(this,args);
      };
    }, mode);
    const warning = mode !== 'motion' && sky.waitForEvent('console',{predicate:e=>e.text().startsWith('Elpis sky')});
    await sky.goto(base);
    if (mode === 'motion') {
      await sky.waitForFunction(()=>window.framesDrawn>=2);
      assert.equal(await sky.evaluate(()=>window.firstSecond),0);
      assert.ok(await sky.evaluate(()=>document.querySelector('canvas').width*document.querySelector('canvas').height<=380000));
      assert.equal(await sky.locator('[data-next] span').innerText(),'星环彼岸');
      async function stopped() {
        await sky.waitForTimeout(350);
        const first = await sky.evaluate(()=>window.framesDrawn);
        await sky.waitForTimeout(350);
        assert.equal(await sky.evaluate(()=>window.framesDrawn),first);
      }
      await sky.click('[data-pause]');
      await stopped();
      for (const [name, time] of [['引力之眼',21], ['时空隧道',32], ['双星黎明',47], ['星光汇聚',62.5], ['星环彼岸',0]]) {
        await sky.locator('[data-next]').press('Enter');
        assert.equal(await sky.locator('[data-next] span').innerText(), name);
        assert.equal(await sky.evaluate(()=>window.flight),time);
        if (name === '星光汇聚') assert.ok(await sky.evaluate(()=>window.particles>0));
        assert.equal(await sky.locator('[data-pause]').getAttribute('aria-label'), '播放星空');
      }
      await stopped();
      await sky.click('[data-pause]');
      await sky.locator('footer').scrollIntoViewIfNeeded();
      await stopped();
      await sky.emulateMedia({reducedMotion:'reduce'});
      await sky.locator('[data-sky-controls]').waitFor({state:'hidden'});
    } else {
      await warning;
    }
    assert.equal(await sky.locator('canvas:visible,[data-sky-controls]:visible').count(),0);
    assert.ok(await sky.locator('.cosmos').evaluate(e=>getComputedStyle(e).backgroundImage.includes('rings-tall.webp')));
    await sky.locator('.intro .preview-link').click();
    await sky.waitForSelector('#md h1');
    await sky.close();
    console.log('Sky',mode,'OK');
  }
});
