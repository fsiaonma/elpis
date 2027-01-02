const assert=require('node:assert/strict');
const fs=require('node:fs');
it('R08 identifies the official npm package in both first prompts without tying the product to a release',()=>{
  const pkg=require('../../package.json');
  assert.equal(pkg.version,'3.1.1');
  assert.equal(pkg.name,'@fsiaonma/elpis');
  assert.equal(pkg.homepage,'https://fsiaonma.github.io/elpis/');
  assert.equal(pkg.repository.url,'git+https://github.com/fsiaonma/elpis.git');
  for(const term of ['elpis','coding-agent','nestjs','全栈框架']) assert.ok(pkg.keywords?.includes(term),term);
  for(const file of ['README.md','README.zh-CN.md','docs/en/home/index.html','docs/index.html',
    'docs/guide/collaboration.md','docs/en/guide.html.in']){
    const text=fs.readFileSync(file,'utf8');
    const prompts=text.match(/(?:Use Elpis|请使用 Elpis)[^<\n]+/g);
    assert.ok(prompts?.length>=2,file);
    assert.ok(prompts.slice(0,2).every(p=>p.includes(pkg.name)),file);
    assert.ok(!text.includes(pkg.name+'@'),file);
    if(!file.includes('guide')) assert.doesNotMatch(text,/3\.1\.0 (?:预览|preview)/);
  }
  const quick=fs.readFileSync('docs/guide/quick-start.md','utf8');
  for(const term of ['npm view @fsiaonma/elpis','github.com/fsiaonma/elpis','package-lock.json']) assert.ok(quick.includes(term));
});

it('R19 separates the current integrity check from the pinned 3.0 rollback',()=>{
  const published=require('../../sdd/part5-ai-engineering/release/v3-23-npm-results.json').publish;
  const guide=fs.readFileSync('docs/guide/quick-start.md','utf8');
  assert.ok(guide.includes('#guide/upgrade-3.0.md'));
  const upgrade=fs.readFileSync('docs/guide/upgrade-3.0.md','utf8');
  assert.ok(upgrade.includes('npm view @fsiaonma/elpis@3.1.1 dist.integrity'));
  assert.ok(upgrade.includes('3.0.0'));
  assert.ok(upgrade.includes(published.integrity));
  assert.ok(!guide.includes('examples/stock'));
  assert.ok(!upgrade.includes('node_modules/@fsiaonma/elpis/examples/'));
});
