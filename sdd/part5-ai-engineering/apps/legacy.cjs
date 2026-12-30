const run = require('../../../scripts/website/browser.cjs');
const assert = require('node:assert/strict');
run(async (open,base)=>{
  const p = await open();
  for(const lang of ['zh','en']){
    await p.goto(base+'harness/index.html#/'+lang+'/after/compare');
    await p.waitForSelector('#panel[data-version="after"][data-step="compare"] .hx-lead');
    assert.match(await p.locator('#panel .hx-lead').first().innerText(),/Eval/);
    console.log('Legacy deep link',lang,'OK');
  }
  await p.close();
});
