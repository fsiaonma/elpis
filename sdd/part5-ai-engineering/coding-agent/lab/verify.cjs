// Run only with a reviewed local candidate. Uses disposable, independent app directories.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {randomUUID,createHash} = require('node:crypto');
const {execFileSync, fork} = require('node:child_process');
const {once} = require('node:events');
const {chromium} = require('playwright-core');
const {environment} = require('../../../../scripts/compat/verify');
const {candidateArchive} = require('../../../../scripts/compat/candidate-archive');
const {staff,resume,recommendation} = require('./browser.cjs');
const [archive,selection,variant,...extra] = process.argv.slice(2);
if (!archive || extra.length || ![undefined,'all','staff','resume'].includes(selection) ||
    ![undefined,'skill','legacy'].includes(variant)) throw Error('Expected <reviewed.tgz> [all|staff|resume] [skill|legacy]');
const legacy = variant === 'legacy';
function legacyArchive() {
  const file = fs.realpathSync(archive);
  assert.ok(fs.statSync(file).isFile());
  const meta = JSON.parse(execFileSync('tar',['-xOf',file,'package/package.json']));
  assert.equal(meta.name,'@fsiaonma/elpis');
  assert.equal(meta.version,'2.2.0');
  return {file, integrity:'sha512-'+createHash('sha512').update(fs.readFileSync(file)).digest('base64')};
}
const {file, integrity} = legacy ? legacyArchive() : candidateArchive(archive);
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'elpis-lab-')));
const env = environment(tmp,process.env.npm_config_cache || path.join(require('node:os').homedir(),'.npm'));
const session = randomUUID();
const run = (cwd,bin,...args) => {
  try { return execFileSync(bin,args,{cwd,env,encoding:'utf8',timeout:90000,stdio:'pipe'}); }
  catch(e) { console.error(e.stdout?.slice(-1800), e.stderr?.slice(-1000)); throw e; }
};

async function exercise(browser, cwd, test) {
  if (test !== staff && !fs.existsSync(path.join(cwd,'observer.cjs'))) {
    fs.copyFileSync(path.join(__dirname,'observer.cjs'),path.join(cwd,'observer.cjs'));
    const server = path.join(cwd,'server.js');
    fs.writeFileSync(server,fs.readFileSync(server,'utf8').replace('process.send?.', "require('./observer.cjs')(app); process.send?."));
  }
  const child = fork('server.js',[],{cwd,env:{...env,_ENV:'production',IP:'127.0.0.1',PORT:'0',LAB_SESSION:session},silent:true});
  let log = '', scanned = false;
  for (const stream of [child.stdout,child.stderr]) stream.on('data', b => { scanned ||= (log+b).includes('SkillScanner'); log=(log+b).slice(-1800); });
  const exit = once(child,'exit');
  const timer = setTimeout(()=>child.kill('SIGKILL'),45000);
  const page = await browser.newPage({viewport:{width:390,height:840}});
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    const [{port}] = await Promise.race([once(child,'message'),exit.then(()=>{throw Error('server stopped');})]);
    const url = 'http://127.0.0.1:'+port;
    const login = () => page.context().addCookies([{name:'lab',value:session,url,httpOnly:true,sameSite:'Strict'}]);
    await login();
    assert.equal((await page.goto(url)).status(),200);
    const resume = await test(page,url,child);
    if (resume) { await login(); await resume(); }
    assert.deepEqual(errors,[]);
    if (test === staff) {
      console.log('AI scanner observed:',scanned);
      if (!legacy) assert.equal(scanned,false);
      const dir = path.join(cwd,'app/public/dist');
      const template = fs.readdirSync(dir).find(n=>n.endsWith('project-list.tpl'));
      assert.ok(template, fs.readdirSync(dir).join(','));
      fs.renameSync(path.join(dir,template),path.join(dir,'missing'));
      assert.equal((await page.request.get(url+'/view/project-list')).status(),500);
    }
  } catch (e) { if (e.message !== 'answer mismatch' && !e.message.startsWith('answer mismatch\n')) console.error(log); throw e; }
  finally { child.kill(); await exit; clearTimeout(timer); await page.close(); }
}
// In the same browser flow, a good HTTP status cannot excuse a wrong answer.
async function negative(browser,cwd) {
  const config = path.join(cwd,'config/config.default.js');
  const original = fs.readFileSync(config,'utf8');
  const skill = path.join(cwd,'dist/skills/read.skill.js');
  async function mustFail() {
    await assert.rejects(exercise(browser,cwd,resume),error=>error.code==='ERR_ASSERTION' && error.message.startsWith('answer mismatch'));
  }
  try {
    for (const [from,to] of [["'推荐'+result.role","'推荐数据'"],['id:turn.id','id:1']]) {
      assert.ok(original.includes(from));
      fs.writeFileSync(config,original.replace(from,to));
      await mustFail();
    }
  } finally { fs.writeFileSync(config,original); }
  fs.renameSync(skill,skill+'.disabled');
  try { await mustFail(); }
  finally { fs.renameSync(skill+'.disabled',skill); }
  console.log('wrong answer, wrong resume, missing Skill rejected');
}

async function verify() {
  env._ENV='local';
  console.log('artifact',integrity,variant || 'no skill');
  const browser = await chromium.launch({channel:'chrome',env});
  try {
    console.log('Chrome',browser.version());
    for (const [name,test] of [['staff',staff],['resume',resume]]) {
      if (selection && selection !== 'all' && selection !== name) continue;
      if (legacy && name === 'resume') { console.log('2.2.0: Core sample not applicable'); continue; }
      const cwd = path.join(tmp,name);
      run(tmp, process.execPath, path.join(__dirname,'project.cjs'), name);
      run(cwd,'npm','install','--package-lock-only',file);
      run(cwd,'npm','ci');
      const locked = require(path.join(cwd,'package-lock.json')).packages['node_modules/@fsiaonma/elpis'];
      assert.equal(locked.integrity,integrity);
      if (variant === 'skill') {
        const target = path.join(cwd,'.agents/skills/elpis-dev');
        fs.mkdirSync(target,{recursive:true});
        fs.copyFileSync(path.join(cwd,'node_modules/@fsiaonma/elpis/skills/elpis-dev/SKILL.md'),path.join(target,'SKILL.md'));
      }
      run(cwd,'npm','test');
      run(cwd,'npm','run','build:prod');
      if (name === 'resume') {
        const next = path.join(tmp,'next');
        fs.mkdirSync(next);
        for (const rel of ['app/modules','app/skills','app/agents','app/pages','config','package.json','package-lock.json',
          'AGENTS.md','elpis.capabilities.json','README.md','tsconfig.json','check.js','build.js','server.js']) {
          fs.cpSync(path.join(cwd,rel),path.join(next,rel),{recursive:true});
        }
        const candidate = run(cwd,'node_modules/.bin/elpis','capability','snapshot');
        const callers = JSON.parse(candidate).items[0].imports.map(i=>i.from).sort();
        assert.deepEqual(callers,['app/modules/resume/api.module.ts','app/skills/read.skill.ts']);
        fs.writeFileSync(path.join(next,'elpis.impact.json'),candidate);
      }
      await exercise(browser,cwd,test);
      console.log(name,'OK');
      if (name === 'resume') {
        const next = path.join(tmp,'next');
        await negative(browser,cwd);
        if (variant === 'skill') fs.cpSync(path.join(cwd,'.agents'),path.join(next,'.agents'),{recursive:true});
        run(next,'npm','ci');
        require('./handoff.cjs')(next,env);
        run(next,'npm','test');
        run(next,'npm','run','build:prod');
        await exercise(browser,next,recommendation);
        console.log('recommendation OK');
        const fault = path.join(tmp,'fault');
        fs.mkdirSync(fault);
        for(const rel of ['package.json','package-lock.json']) fs.copyFileSync(path.join(cwd,rel),path.join(fault,rel));
        if (variant === 'skill') fs.cpSync(path.join(cwd,'.agents'),path.join(fault,'.agents'),{recursive:true});
        run(fault,'npm','ci');
        for(const rel of ['interview.cjs','interview-test.cjs']) fs.copyFileSync(path.join(__dirname,rel),path.join(fault,rel));
        const result = run(fault,process.execPath,'interview-test.cjs');
        console.log(result.split('\n').filter(line=>line.includes('mismatch →')).join('\n'));
      }
    }
  } finally { await browser.close(); }
}
verify().finally(()=>fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})).catch(e=>{console.error(e.message);process.exitCode=1;});
