const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.dirname(require.resolve('@fsiaonma/elpis'));
it('R31 compares contents even at the same version, preserving local instructions and a recovery copy',function(){
  this.timeout(10000);
  const cwd=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'skill-drift-'));
  const tool=path.join(root,'starter/skills.cjs');
  const run=(...args)=>spawnSync(process.execPath,[tool,...args],{cwd,encoding:'utf8'});
  const check=()=>JSON.parse(run('--check').stdout);
  const file=path.join(cwd,'.agents/skills/elpis-dev/SKILL.md');
  try{
    fs.writeFileSync(path.join(cwd,'AGENTS.md'),'team instructions');
    assert.equal(check().state,'missing');
    assert.equal(run('--write').status,0);
    const current=check();
    assert.equal(current.state,'current');
    fs.appendFileSync(file,'\nteam rules');
    const custom=check();
    assert.equal(custom.state,'local-difference');
    assert.equal(custom.version,current.version);
    assert.notEqual(run('--update-dev',custom.local,custom.packaged).status,0);
    assert.ok(fs.readFileSync(file,'utf8').endsWith('team rules'));
    assert.equal(fs.readFileSync(path.join(cwd,'AGENTS.md'),'utf8'),'team instructions');
    fs.unlinkSync(file);
    fs.symlinkSync(path.join(cwd,'AGENTS.md'),file);
    assert.notEqual(run('--check').status,0);
  }finally{fs.rmSync(cwd,{recursive:true,force:true})}
});
