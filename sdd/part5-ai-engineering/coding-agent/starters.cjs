// Inspect the blank starter from the archive, then exercise the separate repository examples.
const assert=require('node:assert/strict');
const {candidateArchive}=require('../../../scripts/compat/candidate-archive');
const {file:archive}=candidateArchive(process.argv[2]);
const {chromium}=require('playwright-core');
const {commands,checkPorts}=require('../../../scripts/quick-start/commands');
const {exercise}=require('../../../scripts/quick-start/browser');
const {environment}=require('../../../scripts/compat/verify');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'starter-accept-')));
const env={...environment(tmp,path.join(os.homedir(),'.npm')),IP:'127.0.0.1',PORT:'8080'};
async function main(){
  const exec=(cwd,bin,...args)=>execFileSync(bin,args,{cwd,env,timeout:90000,stdio:'pipe',encoding:'utf8'});
  exec(tmp,'tar','-xzf',archive);
  for(const type of ['agent','web']){
    const name='empty-'+type;
    const starter=(...args)=>JSON.parse(exec(tmp,process.execPath,'package/starter/start.cjs',type,name,...args));
    const expected=['.gitignore','AGENTS.md','package.json','sdd/README.md'];
    assert.deepEqual(starter().files.sort(),expected);
    assert.ok(!fs.existsSync(path.join(tmp,name)));
    assert.deepEqual(starter('--write').files.sort(),expected);
    console.log(type,'archive created an empty project. Checking the separate repository example.');
    const dir=path.join(tmp,type);
    exec(tmp,process.execPath,path.resolve(__dirname,'../../../examples/starter/start.cjs'),type,type,'--write');
    exec(dir,'npm','install','--package-lock-only',archive);
    exec(dir,'npm','ci');
    console.log(exec(dir,'npm','test').trim().split('\n').slice(-1));
    if(type==='web'){
      const runner=commands(dir,env,new AbortController().signal);
      const browser=await chromium.launch({channel:'chrome',env});
      try {
        await checkPorts();
        await runner.run('npm run build:prod');
        await runner.run('npm run prod','Server runnin on port: 8080');
        for(const width of [1366,390]) await exercise(browser,'prod',width);
      } finally {await browser.close();await runner.stop()}
    }
  }
}
main().finally(()=>fs.rmSync(tmp,{recursive:true,force:true})).catch(e=>{console.error(e.message,e.stdout?.slice(-500),e.stderr?.slice(-500));process.exitCode=1});
