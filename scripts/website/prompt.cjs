const assert = require('node:assert/strict');
const run = require('./browser.cjs');
const firstMessage = lang => require('node:fs').readFileSync(require.resolve(lang ? '../../README.md' : '../../README.zh-CN.md'),'utf8')
  .split('```text\n')[1].split('\n```')[0];

run(async (open, base) => {
  const overview = await open();
  await overview.goto(base + '#index.md');
  await overview.waitForSelector('#guide-shell .hero-badge');
  assert.match(await overview.title(), /^Elpis · /);
  assert.equal(await overview.locator('.hero-badge').getAttribute('href'), '#changelog.md');
  assert.doesNotMatch(await overview.locator('#guide-shell').innerText(), /(?:Elpis |v)\d+\.\d+|\b3\.[01]\.\d+\b/);
  await overview.close();

  for (const lang of ['', 'en/home/']) {
    for (const width of [1440, 390, 320]) {
      for (const javaScriptEnabled of [true, false]) {
        const page = await open({viewport:{width,height:900},javaScriptEnabled});
        await page.goto(base + lang);
        assert.equal(await page.locator('.intro .request, .intro .explain, .intro .staff-check').count(),0);
        const prompts = page.locator('.coding-prompt [data-task]');
        assert.equal(await prompts.count(),4);
        const texts = [];
        if (javaScriptEnabled) {
          // Mock clipboard writes. Never touch the host clipboard.
          await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{window.copied=t;}}}));
        }
        const picker = page.locator('.starter-picker');
        for (const mode of ['web','agent']) {
          if (mode === 'agent') {
            await picker.locator('#starter-web').focus();
            await page.keyboard.press('ArrowRight');
          }
          assert.ok(await picker.locator('#starter-' + mode).isChecked());
          const current = picker.locator('.starter-example:visible');
          assert.equal(await current.count(), 1);
          const command = 'node node_modules/@fsiaonma/elpis/starter/start.cjs ' + mode + ' my-' + mode;
          assert.equal(await current.locator('.command code').textContent(), command);
          assert.ok(await picker.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth));
          const copy = current.locator('[data-clip]');
          assert.equal(await copy.isVisible(), javaScriptEnabled);
          if (javaScriptEnabled) {
            await copy.click();
            assert.equal(await page.evaluate(() => window.copied), command);
          }
        }
        const skills = page.locator('[data-skill]');
        assert.equal(await skills.count(),4);
        const requests = [];
        for (const prompt of await page.locator('[data-task], [data-skill]').all()) {
          const text = await prompt.locator('code').innerText();
          if (await prompt.getAttribute('data-skill') !== null) requests.push(text);
          else texts.push(text);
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
          await prompts.first().locator('button').click();
          await page.waitForFunction(()=>window.getSelection().toString().length>0);
          assert.equal(await page.evaluate(()=>window.getSelection().toString()),texts[0]);
        }
        const walkthrough = page.locator('.coding-prompt .section-head a');
        assert.ok((await walkthrough.getAttribute('href')).endsWith('#guide/collaboration.md'));
        assert.ok((await page.locator('.setup a').getAttribute('href')).endsWith('#guide/quick-start.md'));
        await walkthrough.click();
        const guide = page.locator(lang || !javaScriptEnabled ? 'article[id="guide/collaboration.md"]' : '#md');
        await guide.locator('h1').waitFor();
        const body = await guide.textContent();
        for (const text of texts) assert.ok(body.includes(text),text);
        const steps = guide.locator('pre:has(code)');
        for (const [index, text] of firstMessage(lang).split('\n\n').entries()) {
          assert.equal((await steps.nth(index).locator('code').textContent()).trimEnd(),text);
        }
        if (javaScriptEnabled) {
          await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{window.copied=t;}}}));
          await guide.locator('.project-steps > button').click();
          assert.equal(await page.evaluate(()=>window.copied),firstMessage(lang));
          const buttons = guide.locator(lang ? 'pre.request button' : '.project-step button');
          for (const [index, text] of firstMessage(lang).split('\n\n').entries()) {
            await buttons.nth(index).click();
            assert.equal(await page.evaluate(()=>window.copied),text);
          }
        }
        await guide.locator('a[href="#guide/assistant.md"]').first().click();
        const setup = page.locator(lang || !javaScriptEnabled ? 'article[id="guide/assistant.md"]' : '#md');
        await setup.locator('h1').filter({hasText:/skill/i}).waitFor();
        for (const [i,text] of requests.entries()) {
          assert.ok((await setup.textContent()).includes(text),text);
          if (javaScriptEnabled) {
            const card = setup.locator('.skill-grid section').nth(i);
            await card.locator('button').click();
            assert.equal(await page.evaluate(()=>window.copied),text);
          }
        }
        await setup.locator('details > summary').first().click();
        assert.match(await setup.innerText(),/starter\/skills.cjs --write/);
        assert.ok(await setup.evaluate(el => el.scrollWidth <= el.clientWidth+1));
        if (!javaScriptEnabled) {
          await page.goto(base+lang);
          await page.locator('.setup a').click();
          await page.waitForSelector('article[id="guide/quick-start.md"]');
          assert.match(await page.innerText('body'),/Hello, Mina/);
        }
        await page.goto(base + lang);
        await page.locator('.intro-links .preview-link').click();
        const preview = page.locator(lang || !javaScriptEnabled ? 'article[id="guide/codex-3.1.md"]' : '#md');
        await preview.locator('h1').waitFor();
        const chapter = await preview.innerText();
        assert.ok(chapter.includes('node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent --write'));
        assert.ok(chapter.includes('elpis delivery stock.read --plan') && chapter.includes('npm run delivery'));
        assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await page.close();
      }
      console.log(lang||'zh',width,'4 prompts, copy, selection and static guides OK');
    }
  }

  for (const width of [1220,390,320]) {
    const page = await open({viewport:{width,height:900}});
    await page.goto(base + '#guide/collaboration.md');
    await page.waitForSelector('.project-steps');
    await page.locator('.exercises > summary').click();
    await page.waitForSelector('.exercise-menu');
    await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{window.copied=t;}}}));
    for (const [index,title] of ['创建传统应用','分析已有变更','给应用增加 Agent'].entries()) {
      // The first lesson is already visible before the hash navigation re-renders the chapter.
      const previous = await page.locator('.exercise-menu').elementHandle();
      await page.locator('.exercise-menu a').nth(index).click();
      await page.waitForFunction(menu => !menu.isConnected, previous);
      await previous.dispose();
      const active = page.locator('.lesson:visible');
      await active.locator('h3').filter({hasText:title}).waitFor();
      assert.equal(await active.count(),1);
      const menu = await page.locator('.exercise-menu').boundingBox();
      assert.ok(menu.y >= 0 && menu.y + menu.height < 900);
      assert.ok(await page.locator('.exercise-menu a').nth(index).evaluate(a => {
        const r = a.getBoundingClientRect();
        return a.contains(document.elementFromPoint(r.x + 10, r.y + 5));
      }));
      assert.equal(await active.locator('h4').count(),3);
      assert.equal(await active.locator('li').count(),3);
      assert.ok(await page.locator('.exercise-menu a').nth(index).getAttribute('aria-current'));
      assert.ok(await active.evaluate(el => el.scrollWidth <= el.clientWidth+1));
      for (const i of [0,1]) {
        await active.locator('button').nth(i).click();
        assert.equal(await page.evaluate(()=>window.copied),(await active.locator('pre code').nth(i).textContent()).trimEnd());
      }
    }
    await page.goBack();
    await page.locator('.lesson:visible h3').filter({hasText:'分析已有变更'}).waitFor();
    await page.close();
    console.log(width,'exercise selection, copy and history OK');
  }
});
