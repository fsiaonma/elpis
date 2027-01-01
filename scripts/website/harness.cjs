const assert = require('node:assert/strict');
const run = require('./browser.cjs');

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
    assert.equal(await page.locator('#how-to article:visible').count(), 9);
    await page.locator('.shop-steps a').last().click();
    assert.ok(await page.locator('#how-to-9:target').isVisible());
    await page.goto(root+'harness-lab/');
    await page.waitForURL(root+(en ? '' : 'read/')+'index.html#guide/ai-maintenance.md');
    assert.equal(await page.locator('html').getAttribute('lang'), en ? 'en' : 'zh-CN');
    assert.ok(await page.locator('article:target').isVisible());
  }
  console.log('Bilingual navigation and retired Harness links without JS');

  for (const lang of ['', 'en/home/']) {
    for (const width of [1440,390,320]) {
      const p = await open({viewport:{width,height:840}});
      await p.goto(base + lang);
      await p.locator('.intro .go a').first().click();
      const course = base + (lang ? 'en/' : '') + 'tutorial/index.html';
      await p.waitForURL(course);
      await p.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.copied=t;}}}));
      await p.locator('label[for="case-1"]').click();
      assert.ok(await p.locator('.answer-1').isVisible());
      await p.locator('label[for="case-2"]').click();
      assert.ok(await p.locator('.answer-2').isVisible());
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.locator('.shop-cta a[href="#how-to-1"]').click();
      for (let n = 1; n <= 9; n++) {
        const step = p.locator('#how-to-' + n);
        await step.waitFor();
        assert.equal(await p.locator('#how-to article:visible').count(), 1);
        assert.equal(await p.locator('.shop-steps [aria-current]').getAttribute('href'), '#how-to-' + n);
        await step.locator('.shop-message [data-clip]').click();
        const prompt = await step.locator('.shop-prompt').textContent();
        const brief = await step.locator('.shop-brief p').textContent();
        assert.equal(await p.evaluate(() => window.copied), prompt + '\n\n' + brief);
        await step.locator('.shop-brief summary').click();
        await step.locator('.shop-help summary').click();
        await step.locator('.shop-help [data-clip]').click();
        assert.equal(await p.evaluate(() => window.copied), await step.locator('.shop-help p').first().textContent());
        assert.ok(await step.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth));
        if (n < 9) await step.locator('.shop-next').click();
      }
      await p.reload();
      await p.locator('#how-to-9').waitFor();
      assert.ok(!await p.evaluate(() => !!window.DOCS_BUNDLE));
      await p.goBack();
      await p.locator('#how-to-8').waitFor();
      assert.ok((await p.locator('.site-tools [lang]').getAttribute('href')).endsWith('#how-to-8'));
      await p.evaluate(() => {navigator.clipboard.writeText=()=>Promise.reject(new Error('blocked'));});
      await p.locator('#how-to-8 .shop-message [data-clip]').click();
      await p.waitForFunction(() => {
        const selection = getSelection().toString();
        return [...document.querySelectorAll('#how-to-8 .shop-message p')].every(item => selection.includes(item.textContent));
      });
      const help = p.locator('#how-to-8 .shop-help');
      if (!await help.locator('p').isVisible()) await help.locator('summary').click();
      await help.locator('[data-clip]').click();
      await p.waitForFunction(() => getSelection().toString() === document.querySelector('#how-to-8 .shop-help p').textContent);
      assert.match(await help.locator('[role=status]').innerText(), lang ? /copy manually/i : /手动复制/);
      await p.locator('.site-nav nav a[href$="#index.md"]').click();
      await p.waitForSelector(lang ? 'article[id="index.md"]' : '#guide-shell .hero');
      await p.locator('.site-nav nav a[href$="tutorial/index.html"]').click();
      await p.locator('#how-to-1').waitFor();
      await p.locator('[data-resume]').click();
      await p.locator('#how-to-8').waitFor();
      await p.locator('.shop-cta a[href="#compare"]').click();
      await p.locator('#compare p').first().waitFor();
      await p.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.copied=t;}}}));
      for (const block of await p.locator('#compare>div').all()) {
        await block.locator('button').click();
        assert.equal(await p.evaluate(() => window.copied), await block.locator('p').textContent());
      }
      await p.locator('#compare a[href="#how-to-7"]').click();
      await p.locator('#how-to-7').waitFor();
      await p.locator('.site-tools [lang]').click();
      await p.waitForURL(base+(lang ? '' : 'en/')+'tutorial/index.html#how-to-7');
      await p.locator('#how-to-7').waitFor();
      await p.goto(base+lang+'#how-to-4');
      await p.waitForURL(course+'#how-to-4');
      await p.locator('#how-to-4').waitFor();
      await p.close();
    }
  }
  console.log('Shop tutorial steps, copy, deep links and docs navigation OK');
});
