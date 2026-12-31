// A known, disposable B fixture only. Analyse the original scope before introducing C.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

function extend(cwd,env) {
  const read = name=>fs.readFileSync(path.join(cwd,name),'utf8');
  const write = (name,body)=>fs.writeFileSync(path.join(cwd,name),body);
  const id = 'resume.read';
  function cli(status,...args) {
    const result = spawnSync(path.join(cwd,'node_modules/.bin/elpis'),['capability',...args],{cwd,env,encoding:'utf8'});
    assert.equal(result.status,status,result.stdout+result.stderr);
    return JSON.parse(result.stdout);
  }
  assert.ok(read('AGENTS.md').includes(id));
  assert.equal(cli(0,'list').capabilities[0].id,id);
  assert.equal(cli(0,'show',id).view.verify,'check.js');
  assert.equal(cli(0,'verify',id).acceptance,'not-run');
  const snapshot = () => cli(0,'snapshot');
  const inspect = code => cli(code,'impact',id,'--strict');
  const before = inspect(0);
  assert.equal(before.impact.state,'matched');
  assert.equal(before.coverage.scan.uncoveredEntries,0);
  const source = 'app/modules/resume/recommend.module.ts';
  const original = read('app/modules/resume/service.ts');
  fs.copyFileSync(path.join(__dirname,'recommend.module.ts'),path.join(cwd,source),fs.constants.COPYFILE_EXCL);
  assert.equal(inspect(3).impact.state,'stale');
  const extension = '\nexport function authorizedIds(caller:{allowed:boolean}) {\n  return caller.allowed === true ? [...profiles.keys()] : [];\n}\n';
  write('app/modules/resume/service.ts',original + extension);
  const manifest = JSON.parse(read('elpis.capabilities.json'));
  manifest[0].entries.push(source);
  write('elpis.capabilities.json',JSON.stringify(manifest,null,2)+'\n');
  const candidate = snapshot();
  const updated = JSON.stringify(candidate,null,2);
  assert.ok(updated.includes(source));
  assert.equal(read('app/modules/resume/service.ts'),original + extension);
  assert.equal(inspect(3).coverage.scan.imports,before.coverage.scan.imports+1);
  // Acceptance fixture only. Rebuild the reviewed synthetic snapshot after checking its delta.
  write('elpis.impact.json',updated+'\n');
  assert.equal(inspect(0).impact.state,'matched');
  const page = 'app/pages/project-list/project-list.vue';
  const ui = fs.readFileSync(path.join(__dirname,'recommend.vue'),'utf8');
  write('app/pages/project-list/recommend.vue',ui);
  write(page,read(page).replace('<script setup>',"<script setup>\nimport Recommendations from './recommend.vue'")
    .replace('</main>','  <Recommendations />\n  </main>'));
  write('README.md',read('README.md')+'\n推荐按目标岗位过滤本组授权简历，每人只读一次，只展示姓名和岗位。\n');
}
module.exports = extend;
