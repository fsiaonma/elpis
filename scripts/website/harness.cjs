const assert = require('node:assert/strict');
const run = require('./browser.cjs');
const order = ['1','2','3','4','agent','5','vendor','6','7','slow','scope','8','infra','deploy','9'];

run(async (open, base) => {
  const page = await open({ javaScriptEnabled: false });
  for (const en of [false, true]) {
    const root = base + (en ? 'en/' : '');
    for (const url of [en ? root+'home/' : root, root+'applications/']) {
      await page.goto(url);
      for (const width of [320, 561, 760, 1440]) {
        await page.setViewportSize({ width, height: 840 });
        const links = page.locator('.site-nav nav a:visible');
        assert.deepEqual(await links.allTextContents(), en ? ['Home', 'Tutorial', 'Docs', 'Applications'] : ['首页', '教程', '文档', 'Applications']);
      }
    }
    await page.locator('.site-nav a[href$="tutorial/index.html"]').click();
    assert.equal(await page.locator('#how-to article:visible').count(), order.length);
    await page.locator('.shop-steps a').last().click();
    assert.ok(await page.locator('#how-to-9:target').isVisible());
    await page.goto(root+'harness-lab/');
    await page.waitForURL(root+(en ? '' : 'read/')+'index.html#guide/ai-maintenance.md');
    assert.equal(await page.locator('html').getAttribute('lang'), en ? 'en' : 'zh-CN');
    assert.ok(await page.locator('article:target').isVisible());
  }
  console.log('Bilingual navigation and retired Harness links without JS');

  for (const lang of ['', 'en/home/']) {
    for (const width of [1354, 1024, 390, 320]) {
      const desktop = width > 960;
      const height = width === 1354 ? 963 : 760;
      const p = await open({viewport:{width,height}});
      await p.goto(base + lang);
      await p.locator('.intro .go a').first().click();
      const course = base + (lang ? 'en/' : '') + 'tutorial/index.html';
      await p.waitForURL(course);
      await p.waitForSelector('.in-session');
      await p.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.copied=t;}}}));
      const position = () => p.evaluate(() => {
        const top = selector => document.querySelector(selector).getBoundingClientRect().top;
        return [scrollY,top('.shop-steps'),top('.shop-controls'),top('.shop-content')];
      });
      const start = await position();
      assert.equal(start[0],0);
      const minus = p.locator('[data-adjust="-1"]');
      const result = p.locator('.order output');
      assert.equal(await result.textContent(),lang ? 'Short by 3' : '还差 3 把');
      for (let i=0;i<3;i++) await minus.click();
      assert.equal(await result.textContent(),lang ? 'Exact fit' : '刚好够卖');
      await minus.click();
      assert.equal(await result.textContent(),lang ? 'Enough' : '够卖');
      await p.locator('[data-adjust="1"]').click();
      const select = p.locator('.shop-controls select');
      if (desktop) {
        await p.locator('.shop-shortcut').click();
        await p.locator('#how-to-scope').waitFor();
        assert.deepEqual(await position(),start);
        await p.goBack();
        await p.locator('#how-to-1').waitFor();
      }
      const navY = () => p.locator('.shop-steps a').first().evaluate(el=>el.getBoundingClientRect().top);
      const first = await navY();
      for (const n of [4,2,5,1,3,6,7,8,9,10,11,12,13,14,15]) {
        const id = order[n-1];
        if (desktop) await p.locator('.shop-steps a').nth(n-1).click();
        else await select.selectOption(String(n-1));
        const step = p.locator('#how-to-' + id);
        await step.waitFor();
        if (n <= 5 || width === 1354) assert.equal(await navY(),first);
        const lab = step.locator('.shop-lab');
        if (['7','scope','infra','deploy'].includes(id)) {
          const options = lab.locator('.lab-pick button');
          const expected = {7:['src/stock.skill.js','src/stock.skill.js + src/web.js'],scope:['scope-mismatch','passed','incomparable'],infra:['rolloutFits=false','rolloutFits=true'],
            deploy:['checks.response=false','checks.response=true']}[id];
          for (let i=0;i<expected.length;i++) {
            await options.nth(i).click();
            assert.equal(await lab.locator('code:visible').textContent(),expected[i]);
            assert.equal(await options.nth(i).getAttribute('aria-pressed'),'true');
          }
          if (id==='scope') {
            const [source] = await Promise.all([p.waitForEvent('popup'),lab.locator('a').click()]);
            await source.waitForLoadState('domcontentloaded');
            const fs = require('node:fs');
            const text = fs.readFileSync(require.resolve('../../docs/site/shop-audit.txt'),'utf8');
            assert.equal((await source.locator('body').innerText()).trim(),text.trim());
            await source.close();
          }
        }
        assert.deepEqual(await position(),start);
        if (!await lab.count()) assert.equal(await p.locator('.shop-content').evaluate(el=>el.scrollTop),0);
        assert.equal(await p.locator('#how-to article:visible').count(),1);
        assert.equal(await p.locator('.shop-steps [aria-current]').getAttribute('href'), '#how-to-' + id);
        for (const kind of ['plain','elpis','help']) {
          const box = step.locator('.shop-' + kind);
          if (kind==='help') await box.locator('summary').click();
          await box.locator('[data-clip]').click();
          assert.equal(await p.evaluate(() => window.copied),await box.locator('p').textContent());
        }
        assert.ok(await step.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth));
        await p.locator('.shop-content').evaluate(el => {el.scrollTop=el.scrollHeight;});
        assert.deepEqual(await position(),start);
      }
      await p.reload();
      await p.locator('#how-to-9').waitFor();
      assert.deepEqual(await position(),start);
      assert.ok(!await p.evaluate(() => !!window.DOCS_BUNDLE));
      for (const id of ['deploy','infra','8']) {
        await p.goBack();
        await p.locator('#how-to-' + id).waitFor();
      }
      assert.ok((await p.locator('.site-tools [lang]').getAttribute('href')).endsWith('#how-to-8'));
      await p.evaluate(() => {navigator.clipboard.writeText=()=>Promise.reject(new Error('blocked'));});
      for (const kind of ['elpis','help']) {
        const box = p.locator('#how-to-8 .shop-' + kind);
        if (kind==='help' && !await box.locator('p').isVisible()) await box.locator('summary').click();
        await box.locator('[data-clip]').click();
        await p.waitForFunction(selector=>getSelection().toString()===document.querySelector(selector).textContent,
          '#how-to-8 .shop-'+kind+' p');
        assert.match(await box.locator('[role=status]').innerText(),lang ? /copy manually/i : /手动复制/);
      }
      await p.locator('[data-move="-1"]').press('Enter');
      await p.locator('#how-to-scope').waitFor();
      await p.locator('[data-move="1"]').click();
      await p.locator('#how-to-8').waitFor();
      assert.deepEqual(await position(),start);
      await p.locator('.site-tools [lang]').click();
      await p.waitForURL(base+(lang ? '' : 'en/')+'tutorial/index.html#how-to-8');
      await p.locator('#how-to-8').waitFor();
      await p.goto(base+lang+'#how-to-4');
      await p.waitForURL(course+'#how-to-4');
      await p.locator('#how-to-4').waitFor();
      assert.deepEqual(await position(),start);
      await p.locator('.site-nav nav a[href$="#index.md"]').click();
      await p.waitForSelector(lang ? 'article[id="index.md"]' : '#guide-shell .hero');
      await p.locator('.site-nav nav a[href$="tutorial/index.html"]').click();
      await p.locator('#how-to-1').waitFor();
      await p.close();
      console.log(lang || 'zh', width, 'stationary controls, visible-only copy, history, locale, docs OK');
    }
  }
});
