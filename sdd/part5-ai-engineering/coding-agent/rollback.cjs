// Compare the actual contents of two reviewed archives even if their version fields match.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const {candidateArchive} = require('../../../scripts/compat/candidate-archive');
const {environment} = require('../../../scripts/compat/verify');
const published = require('../release/v3-23-npm-results.json').publish;

const [stable,trial] = process.argv.slice(2).map(candidateArchive);
assert.equal(stable.integrity,published.integrity);
assert.notEqual(stable.integrity,trial.integrity);
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'elpis-restore-')));
try {
  const env = environment(tmp,process.env.npm_config_cache || path.join(os.homedir(),'.npm'));
  const cwd = path.join(tmp,'consumer');
  fs.mkdirSync(cwd);
  const run = (dir,bin,...args)=>execFileSync(bin,args,{cwd:dir,env,encoding:'utf8',timeout:120000});
  const npm = (...args)=>run(cwd,'npm',...args);
  fs.writeFileSync(path.join(cwd,'package.json'),'{"private":true}');
  const installed = path.join(cwd,'node_modules/@fsiaonma/elpis');
  const app = path.join(cwd,'app');
  function check(archive) {
    const lock = JSON.parse(fs.readFileSync(path.join(cwd,'package-lock.json')));
    assert.equal(lock.packages['node_modules/@fsiaonma/elpis'].integrity,archive.integrity);
    assert.equal(fs.existsSync(path.join(installed,'starter/start.cjs')),archive===trial);
    assert.match(run(app,process.execPath,'check.js'),/stock.read OK/);
    assert.match(run(app,process.execPath,'agent.js'),/answer-mismatch -> passed/);
  }
  npm('install',stable.file);
  fs.cpSync(path.join(installed,'examples/stock'),app,{recursive:true});
  const original = ['package.json','package-lock.json'].map(name=>[name,fs.readFileSync(path.join(cwd,name))]);
  check(stable);
  npm('install',trial.file);
  check(trial);
  for(const [name,data] of original) fs.writeFileSync(path.join(cwd,name),data);
  npm('ci');
  check(stable);
  console.log('published 3.0.0 → local candidate → published 3.0.0 OK');
} finally { fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3}); }
