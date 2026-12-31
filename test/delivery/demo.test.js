const assert = require('node:assert/strict');
const fs = require('node:fs');
it('VD-08 links both languages to replayable steps without JavaScript', () => {
  for (const page of ['README.md','README.zh-CN.md','docs/index.html','docs/en/home/index.html']) {
    assert.match(fs.readFileSync(page,'utf8'),/stock-demo.html/);
  }
  const body = fs.readFileSync('docs/stock-demo.html','utf8').split('<script>')[0];
  for(const word of ['lang="en"','lang="zh-CN"','node check.js','node agent.js','answer-mismatch','passed (fixed)','npm install --save-exact @fsiaonma/elpis\n']) assert.ok(body.includes(word));
});

it('VD-08 gives both projects the same defect and independent field policy',function(){
  this.timeout(10000);
  assert.match(fs.readFileSync('docs/stock-demo.html','utf8'),/recommendation-demo.html/);
  const page=fs.readFileSync('docs/recommendation-demo.html','utf8');
  for(const word of ['lang="en"','lang="zh-CN"','recommendation-demo.cjs','synthetic','npm install --ignore-scripts --save-exact @fsiaonma/elpis\n','target="_blank"'])
    assert.ok(page.includes(word),word);
  const run=()=>JSON.parse(require('node:child_process').execFileSync(process.execPath,
    ['docs/recommendation-demo.cjs'],{encoding:'utf8'}));
  const report=run();
  assert.deepEqual(report,run());
  for(const key of ['plain','elpis']){
    assert.equal(report[key].before.local,true);
    assert.equal(report[key].before.state,'failed');
    assert.equal(report[key].after.state,'passed');
    assert.equal(report[key].after.deniedReads,0);
    assert.equal(report[key].after.adjacent,true);
  }
  assert.deepEqual(report.elpis.before.failed,[{rule:'AC-02',kind:'data'}]);
  assert.doesNotMatch(JSON.stringify(report),/synthetic-contact/);
});
