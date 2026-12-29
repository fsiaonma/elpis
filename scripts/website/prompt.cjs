const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open,base) => {
  for (const lang of ['', 'en/home/']) {
    for (const width of [1440,390,320]) {
      for (const javaScriptEnabled of [true,false]) {
        const page = await open({viewport:{width,height:900},javaScriptEnabled});
        await page.goto(base+lang);
        const section = page.locator('.coding-prompt');
        const text = await section.locator('code').innerText();
        assert.ok(text.includes('Elpis'));
        await section.scrollIntoViewIfNeeded();
        assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth));
        const button = section.locator('[data-clip]');
        assert.equal(await button.isVisible(),javaScriptEnabled);
        if (javaScriptEnabled) {
          // Local browser fixture. Don't access the system clipboard.
          await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.copied=t;}}}));
          await button.click();
          assert.equal(await page.evaluate(()=>window.copied),text);
          await page.locator('.intro [data-clip]').click();
          assert.equal(await page.evaluate(()=>window.copied),'npm i @fsiaonma/elpis');
        }
        const link = section.locator('a');
        assert.ok((await link.getAttribute('href')).endsWith('#guide/quick-start.md'));
        if (!javaScriptEnabled) {
          await link.click();
          await page.waitForSelector('article');
          assert.match(await page.innerText('body'),/Hello, Mina/);
        }
        await page.close();
      }
      console.log(lang||'zh', width,'copy and static fallback OK');
    }
  }
});
