// Recheck the reviewed local trial archive. No application source is loaded from sibling projects.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const [zip, candidate] = process.argv.slice(2).map(f => path.resolve(f));
const root = path.resolve(__dirname,'../../..');
const digest = (file, alg, encoding) => createHash(alg).update(fs.readFileSync(file)).digest(encoding);
assert.equal(digest(zip,'sha256','hex'), '9ce6577d34dca4e1812563c8d46ef529224b1faecd6a29eb6cd90a5af09d2ab9');
const integrity = 'sha512-' + digest(candidate,'sha512','base64');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'ca08-'));
const work = path.join(tmp,'part9');
const probes = path.join(work,'recheck');
const env = {PATH:process.env.PATH, HOME:tmp, TMPDIR:tmp, IP:'127.0.0.1', ELPIS_ROOT:root,
  npm_config_cache:path.join(os.homedir(),'.npm'), npm_config_offline:'true'};
function run(cwd, cmd, args, mode='normal') {
  const out = execFileSync(cmd, args, {cwd, env:{...env, PROBE_MODE:mode}, encoding:'utf8',timeout:150000,stdio:'pipe'});
  console.log(cmd, args[0], mode, out.trim().split('\n').slice(-3).join(' '));
  return out;
}
function install(key) {
  const cwd = path.join(work,key);
  const config = path.join(cwd,'config/config.default.js');
  const source = fs.readFileSync(config,'utf8');
  const old = key.startsWith('t') ? 'trace: { use: NoFileStore }' : 'trace: { use: NoArchive, maxRetained: 0 }';
  assert.ok(source.includes(old));
  fs.writeFileSync(config,source.replace(old, "trace: { mode: 'summary', path: '.elpis/audit' }"));
  const lock = path.join(cwd,'package-lock.json');
  const data = JSON.parse(fs.readFileSync(lock,'utf8'));
  const entry = data.packages['node_modules/@fsiaonma/elpis'];
  assert.equal(entry.resolved,'file:vendor/elpis.tgz');
  fs.copyFileSync(candidate,path.join(cwd,'vendor/elpis.tgz'));
  entry.integrity = integrity;
  fs.writeFileSync(lock,JSON.stringify(data,null,2));
  fs.writeFileSync(path.join(work,'logs',key+'.copy'),cwd);
  run(cwd,'npm',['ci','--offline','--ignore-scripts','--no-audit','--no-fund']);
  run(cwd,'npm',['run','build']);
  const tests = run(cwd,'npm',['test']);
  assert.match(tests,/pass [1-9]\d*/);
  return cwd;
}
function verify(key) {
  console.log('Recheck',key);
  const cwd = install(key);
  const id = key.startsWith('t') ? 'resume.evidence' : 'resume.chat';
  for (const mode of key.endsWith('b') ? ['normal','wrong','swap','missing'] : ['normal']) {
    const out = run(work,process.execPath,['recheck/browser.cjs',key],mode);
    assert.ok(out.includes(key+' OK'));
    if (mode === 'normal') {
      const targets = JSON.parse(fs.readFileSync(path.join(cwd,'guest.flag'),'utf8'));
      assert.equal(new Set(targets).size,2);
      const accesses = fs.readFileSync(path.join(cwd,'access.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
      const hits = phase => accesses.filter(a => a.phase === phase).flatMap(a => a.ids).filter(v => targets.includes(v));
      assert.equal(new Set(hits('member')).size,2);
      assert.ok(accesses.some(a => a.phase === 'guest'));
      assert.deepEqual(hits('guest'),[]);
      console.log(key,'both records observed for member, zero for guest');
    }
    const log = fs.readFileSync(path.join(work,'logs/verify',key+'-server.log'),'utf8');
    const ids = [...log.matchAll(/^CA08_VERIFIED ([a-f0-9-]+)$/gm)].map(m => m[1]);
    assert.equal(ids.length,mode === 'missing' ? 0 : mode === 'normal' ? 2 : 1);
    assert.equal(new Set(ids).size,ids.length);
    if (ids.length) run(cwd, process.execPath,[path.join(probes,'trace.cjs'),id,...ids]);
  }
}
try {
  run(tmp,'unzip',['-q',zip,'part9/recheck/*','part9/[ts][bc]/*']);
  fs.mkdirSync(path.join(work,'logs/verify'),{recursive:true});
  for (const key of ['tb','sb']) {
    const file = path.join(probes,key+'.cjs');
    const start = 'await page.context().clearCookies()';
    const ids = key === 'tb' ? 'cmds.map(c=>c.rid)' : 'ids';
    let script = fs.readFileSync(file,'utf8').replace(start,
      `fs.writeFileSync(cwd+'/guest.flag',JSON.stringify(${ids})); ${start}`);
    if (key === 'tb') script = script.replace('assert(t.correct&&', 'assert.equal(t.score,i?0:100);assert(t.correct&&');
    else script = script.replace('assert(reads.length&&','assert(reads.length===2&&');
    fs.writeFileSync(file,script);
  }
  fs.copyFileSync(path.join(__dirname,'ca08-probe.cjs'),path.join(probes,'trace.cjs'));
  for (const group of ['t','s']) {
    verify(group+'b');
    verify(group+'c');
    const impact = run(work,'python3',['recheck/handoff.py',group+'c']);
    assert.match(impact,/resume\.match .*stale/);
    for (const key of [group+'b',group+'c']) fs.rmSync(path.join(work,key),{recursive:true,force:true});
  }
} catch (e) {
  console.error(e.stdout?.slice(-600),e.stderr?.slice(-500),e.message.slice(0,250),e.stack.split('\n').filter(l=>l.includes('ca08.cjs:')));
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
