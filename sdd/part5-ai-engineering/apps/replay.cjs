// Usage: node replay.cjs radar /absolute/path/to/repo baseline | <40-char-commit>
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function plan(id, revision) {
  const row = require('./apps.json').find(app=>app.id===id);
  assert.ok(row,'Unknown application');
  const old = revision === 'baseline';
  const sha = old ? row.base : revision;
  assert.match(sha,/^[a-f0-9]{40}$/);
  const commands = row.commands.filter(name=>!(old && id==='demo' && name==='test'));
  return {sha,old,commands};
}
function checks(id, old) {
  if (old) return [];
  const dir = id === 'rag' ? 'dist-demo' : id === 'radar' ? 'site-fixture' : 'docs';
  const steps = [['npm','run','verify:elpis'], ['npm','run','verify:impact'], ['npm','run','verify:business']];
  if (['lens','careermap'].includes(id)) steps.push(['node','scripts/check-trace.cjs']);
  if (id === 'rag') steps.push(['npm','run','build:demo']);
  if (id === 'radar') steps.push(['node',path.join(__dirname,'radar-fixture.cjs')]);
  steps.push(['node','scripts/check-site.cjs',dir], ['node',path.join(__dirname,'browser.cjs'),id,dir]);
  return steps;
}
function replay(id,repo,revision) {
  const {sha,old,commands} = plan(id,revision);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'elpis-replay-'));
  assert.ok(path.isAbsolute(repo));
  const env = Object.fromEntries(['PATH','HOME','TMPDIR','LANG','CI','npm_config_offline','PLAYWRIGHT_BROWSERS_PATH']
    .filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
  const run = (cmd, args) => execFileSync(cmd,args,{cwd:dir,env,stdio:'inherit',timeout:300000});
  try {
    const archive = dir+'.tar';
    try {
      run('git',['-C',repo,'archive','-o',archive,sha]);
      run('tar',['-xf',archive]);
    } finally { fs.rmSync(archive,{force:true}); }
    const pkg = JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
    assert.equal(pkg.name,'elpis-'+id);
    const version = old ? '2.2.0' : '3.0.0';
    assert.equal(pkg.dependencies['@fsiaonma/elpis'],version);
    run('npm',['ci','--no-fund','--no-audit','--ignore-scripts']);
    const installed = path.join(dir,'node_modules/@fsiaonma/elpis');
    assert.equal(fs.realpathSync(installed),path.join(fs.realpathSync(dir),'node_modules/@fsiaonma/elpis'));
    assert.equal(JSON.parse(fs.readFileSync(path.join(installed,'package.json'))).version,version);
    if (!old) run(process.execPath,[path.join(__dirname,'verify-elpis.cjs')]);
    for (const cmd of commands) run('npm',['run',cmd]);
    if (id !== 'radar') {
      const entries = fs.readdirSync(path.join(dir,'app/public/dist'),{recursive:true}).filter(f=>f.endsWith('.tpl'));
      assert.ok(entries.length, 'Missing production template');
      console.log('templates',entries.length);
    }
    for (const [cmd,...args] of checks(id,old)) run(cmd,args);
    console.log('REPLAY OK',id,sha,version);
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
if (require.main === module) replay(...process.argv.slice(2));
module.exports = {plan,checks};
