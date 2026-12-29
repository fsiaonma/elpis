const assert = require('node:assert/strict');
const run = require('./browser.cjs');

run(async (open, base) => {
  for (const lang of ['', 'en/home/']) {
    for (const width of [1440, 390, 320]) {
      for (const javaScriptEnabled of [true, false]) {
        const page = await open({viewport:{width,height:900},javaScriptEnabled});
        await page.goto(base + lang);
        const hero = page.locator('.intro [data-task="staff"]');
        const box = await hero.boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height < 900);
        const prompts = page.locator('[data-task]');
        assert.equal(await prompts.count(),4);
        const texts = [];
        if (javaScriptEnabled) {
          // Mock clipboard writes. Never touch the host clipboard.
          await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.copied=t;}}}));
        }
        for (const prompt of await prompts.all()) {
          const text = await prompt.locator('code').innerText();
          texts.push(text);
          assert.ok(await prompt.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth));
          const button = prompt.locator('[data-clip]');
          assert.equal(await button.isVisible(),javaScriptEnabled);
          if (javaScriptEnabled) {
            await button.click();
            assert.equal(await page.evaluate(()=>window.copied),text);
          }
        }
        if (javaScriptEnabled) {
          await page.locator('.intro .command:not(.request) [data-clip]').click();
          assert.equal(await page.evaluate(()=>window.copied),'npm i @fsiaonma/elpis');
          await page.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error('blocked'));});
          await hero.locator('button').click();
          await page.waitForFunction(()=>window.getSelection().toString().length>0);
          assert.equal(await page.evaluate(()=>window.getSelection().toString()),texts[0]);
        }
        const walkthrough = page.locator('.coding-prompt .section-head a');
        assert.equal(await page.locator('.staff-check a').getAttribute('href'),await walkthrough.getAttribute('href'));
        assert.ok((await page.locator('.setup a').getAttribute('href')).endsWith('#guide/quick-start.md'));
        await walkthrough.click();
        const guide = page.locator(lang || !javaScriptEnabled ? 'article[id="guide/assistant.md"]' : '#md');
        await guide.locator('h1').waitFor();
        const body = await guide.textContent();
        for (const text of texts) assert.ok(body.includes(text),text);
        if (!javaScriptEnabled) {
          await page.goto(base+lang);
          await page.locator('.setup a').click();
          await page.waitForSelector('article[id="guide/quick-start.md"]');
          assert.match(await page.innerText('body'),/Hello, Mina/);
        }
        await page.close();
      }
      console.log(lang||'zh',width,'4 prompts, copy, selection and static guides OK');
    }
  }
});
