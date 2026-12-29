const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open, base) => {
  const phone = {viewport:{width:390,height:844}};
  const plain = await open({...phone,javaScriptEnabled:false});
  await plain.goto(base);
  assert.equal(await plain.locator('.app-card:visible').count(),8);
  await plain.locator('.go a').first().click();
  await plain.waitForURL(base+'read/index.html#guide/quick-start.md');
  assert.equal(await plain.locator('article').count(),17);
  assert.match(await plain.locator('article:target').innerText(),/Hello, Mina/);
  await plain.goto(base+'en/home/');
  await plain.locator('.go a').first().click();
  assert.equal(await plain.locator('article:visible').count(),14);
  await plain.close();
  console.log('Static guides 17 + 14');

  const p = await open();
  const views = ['', 'applications/', 'en/home/', 'en/applications/'];
  for (const view of views) {
    await p.goto(base+view);
    assert.equal(await p.locator('.app-card:visible').count(),8);
    assert.equal(await p.locator('canvas:visible').count(),0);
    for (const width of [320,360,375,390,600,761,820,1024,1280,1440]) {
      await p.setViewportSize({width,height:844});
      const bad = await p.evaluate(() => {
        const elements = document.querySelectorAll('.site-nav a,.pitch,.go a,.app-card,.section-head a,.command,.receipt');
        return [...elements].filter(e => {
          const bounds=e.getBoundingClientRect();
          return bounds.right>innerWidth+1 || bounds.left < -1 || e.scrollWidth > e.clientWidth+1;
        }).map(e => e.className || e.textContent);
      });
      assert.deepEqual(bad,[],view+' '+width+' '+bad.join(' '));
      if (view === '' || view === 'en/home/') {
        const highlighted = await p.locator('.pitch strong').evaluate(el =>
          el.getClientRects().length === 1 && getComputedStyle(el).color !== getComputedStyle(el.parentElement).color);
        assert.ok(highlighted, view+' '+width+' slogan highlight');
      }
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), view+' '+width);
    }
  }
  for (const view of ['', 'en/home/']) {
    await p.goto(base+view);
    for (const width of [1728, 1920]) {
      await p.setViewportSize({width, height:962});
      const {left, right, offsets} = await p.evaluate(() => {
        const nav = document.querySelector('.site-nav').getBoundingClientRect();
        const offsets = ['.intro', '.showcase', '.workflow', '.layers', 'footer.wrap']
          .map(selector => document.querySelector(selector).getBoundingClientRect().left);
        return {left:nav.left, right:document.documentElement.clientWidth-nav.right, offsets};
      });
      assert.ok(left >= width * .04 && left <= width * .06, view+' '+width+' left margin '+left);
      assert.ok(Math.abs(left-right)<1 && offsets.every(x => Math.abs(x-left)<1));
    }
  }
  console.log('Wide homepages, aligned navigation, hero and sections');
  await p.goto(base);
  await p.locator('.go a').first().press('Enter');
  await p.waitForSelector('#md h1');
  await p.goBack();
  await p.waitForSelector('.cosmos');
  await p.close();
  console.log('40 responsive layouts, reduced motion and keyboard');

  for (const mode of ['missing','shader','motion']) {
    const sky = await open({...phone,reducedMotion:'no-preference'});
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
        if (args[0]===this.POINTS) {
          window.framesDrawn++;
          window.starCount=args[2];
        }
        return draw.apply(this,args);
      };
    }, mode);
    const warning = mode !== 'motion' && sky.waitForEvent('console',{predicate:e=>e.text().startsWith('Elpis sky')});
    await sky.goto(base);
    if (mode === 'motion') {
      await sky.waitForFunction(()=>window.framesDrawn>=2);
      assert.ok(await sky.evaluate(()=>window.starCount<=26000 && document.querySelector('canvas').width*document.querySelector('canvas').height<=380000));
      await sky.locator('[data-next]').press('Enter');
      assert.equal(await sky.locator('[data-next] span').innerText(),'初生星云');
      async function stopped() {
        await sky.waitForTimeout(350);
        const first = await sky.evaluate(()=>window.framesDrawn);
        await sky.waitForTimeout(350);
        assert.equal(await sky.evaluate(()=>window.framesDrawn),first);
      }
      await sky.click('[data-pause]');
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
    assert.ok(await sky.locator('.cosmos').evaluate(e=>getComputedStyle(e).backgroundImage.includes('galaxy.webp')));
    await sky.locator('.go a').first().click();
    await sky.waitForSelector('#md h1');
    await sky.close();
    console.log('Sky',mode,'OK');
  }
});
