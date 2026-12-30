const assert = require('node:assert/strict');
const fs = require('node:fs');
it('VD-08 links both languages to replayable steps without JavaScript', () => {
  for (const page of ['README.md','README.zh-CN.md','docs/index.html','docs/en/home/index.html']) {
    assert.match(fs.readFileSync(page,'utf8'),/stock-demo.html/);
  }
  const body = fs.readFileSync('docs/stock-demo.html','utf8').split('<script>')[0];
  for(const word of ['lang="en"','lang="zh-CN"','node check.js','node agent.js','answer-mismatch','passed (fixed)','3.0.0']) assert.ok(body.includes(word));
});
