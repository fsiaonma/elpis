const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.dirname(require.resolve('@fsiaonma/elpis'));
for(const mode of ['agent','web']) it('VD-02A '+mode+' generated workflow without and with project Skills',function(){
  this.timeout(60000);
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vd-app-'));
  const cwd=path.join(dir,'app');
  function run(args,ok=true,where=cwd) {
    const r=spawnSync(process.execPath,args,{cwd:where,encoding:'utf8',timeout:15000});
    assert.equal(r.status===0,ok,r.stderr+r.stdout);
    return r.stdout;
  }
  try {
    run([path.join(root,'examples/starter/start.cjs'),mode,'app','--write'],true,dir);
    const file=name=>path.join(cwd,name);
    assert.ok(require(file('package.json')).scripts.delivery);
    assert.match(fs.readFileSync(file('AGENTS.md'),'utf8'),/npm run delivery/);
    const delivery=fs.readFileSync(file('delivery.cjs'),'utf8');
    assert.doesNotMatch(delivery,/planCapabilityChecks|readDeliveryKnowledge|createDeliveryInspector/);
    assert.ok(delivery.includes(mode==='web'?'Hello, Mina':'A1 库存 7'));
    fs.mkdirSync(file('node_modules/@fsiaonma'),{recursive:true});
    fs.symlinkSync(root,file('node_modules/@fsiaonma/elpis'),'junction');
    if(mode==='web'){
      for (const dep of ['@types','@nestjs']) fs.symlinkSync(path.resolve(require.resolve(dep==='@types'?'@types/node/package.json':'@nestjs/core/package.json'),'../..'),file('node_modules/'+dep),'junction');
      run([require.resolve('typescript/bin/tsc'),'-p','tsconfig.json']);
    }
    const snapshot=run([path.join(root,'dist/cli.js'),'capability','snapshot']);
    fs.writeFileSync(file('elpis.impact.json'),snapshot);
    const target=file(mode==='web'?'dist/modules/hello/hello.controller.js':'agent.js');
    const normal=fs.readFileSync(target,'utf8');
    const fault=mode==='web'?normal.replace('return this.success(', 'if(name==="Mina") return this.fail("denied",445); return this.success('):
      normal.replace('result.available}', '39}');
    assert.notEqual(normal,fault);
    for(const skills of [false,true]){
      if(skills) run([path.join(root,'starter/skills.cjs'),'--write']);
      fs.writeFileSync(target,fault);
      run(['check.js']);
      const output=run(['delivery.cjs','--record'],false);
      assert.match(output,/"state":"failed"/);
      const failed=JSON.parse(output.trim().split('\n').at(-1));
      assert.equal(require(file('package.json')).scripts['delivery:inspect'],'node delivery.cjs --inspect');
      const request=failed.requestId||failed.runId;
      assert.ok(request);
      fs.writeFileSync(target,'throw Error("must not execute again")');
      const incident=JSON.parse(run(['delivery.cjs','--inspect',request]));
      assert.equal(incident.finding,mode==='web'?'refused':'answer');
      assert.equal(incident.history,true);
      assert.equal(JSON.parse(run(['delivery.cjs','--inspect','../missing'],false)).finding,'blocked');
      fs.writeFileSync(target,normal);
      assert.match(run(['delivery.cjs']),/"state":"passed"/);
    }
    fs.unlinkSync(file('elpis.impact.json'));
    assert.match(run(['delivery.cjs'],false),/incomplete/);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
