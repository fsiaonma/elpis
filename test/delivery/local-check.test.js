const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.dirname(require.resolve('@fsiaonma/elpis'));
const cli=path.join(root,'dist/cli.js');

function fixture(ai,fn) {
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'local-check-'));
  const write=(name,text)=>fs.writeFileSync(path.join(cwd,name),text);
  const def={id:ai?'resume.analyze':'employee.transfer',purpose:'directory',contract:'department',
    implementation:'app/service.js',entries:['app/entry.js'],rules:'policy.md',verify:'app/check.test.js',
    evidence:'policy.md',analysis:{sources:['app'],knowledge:[{category:'business_rule',title:'scope'}]}};
  if(ai) def.skills=['extract'];
  const exec=(args,status=0,bin=process.execPath)=>{
    const r=spawnSync(bin,args,{cwd,encoding:'utf8',timeout:10000});
    assert.equal(r.status,status,r.stderr+r.stdout);
    return r.stdout;
  };
  const read=(args,status=0)=>JSON.parse(exec([cli,...args],status));
  const save=()=>write('elpis.capabilities.json',JSON.stringify([def]));
  const good="module.exports=(actor,id)=>actor==='east'?id:null;";
  try {
    fs.mkdirSync(path.join(cwd,'app'));
    save();
    write('policy.md','scope');
    write('package.json',JSON.stringify({name:'demo',private:true,scripts:{test:'node app/check.test.js'}}));
    write('app/entry.js',ai?"exports.execute=require('./service');":"module.exports=require('./service');");
    write('app/service.js',good);
    write('app/check.test.js',`const assert=require('node:assert/strict');
      const action=require('./entry')${ai?'.execute':''};
      assert.equal(action('east','a'),'a');
      assert.equal(action('east','b'),'b');
      assert.equal(action('west','a'),null);`);
    fn({cwd,write,read,exec,save,def,good});
  } finally {fs.rmSync(cwd,{recursive:true,force:true});}
}
for(const ai of [true,false]) it('R15 finds and reuses an existing '+(ai?'skill':'web')+' regression without a delivery adapter',function(){
  this.timeout(30000);
  fixture(ai,({cwd,exec,write,read,def,save,good})=>{
    for(const installed of [false,true]){
      if(installed){
        exec([path.join(root,'starter/skills.cjs'),'--write']);
        def.id+='.renamed';
        save();
      }
      write('app/service.js',"module.exports=(actor,id)=>id;");
      const verify=()=>read(['capability','verify',def.id]);
      const info=verify();
      assert.equal(info.acceptance,'not-run');
      const local=info.delivery.local;
      assert.deepEqual(local.command,['npm','test']);
      assert.equal(local.test,def.verify);
      assert.equal(local.scope,'suite');
      const delivery=read(['delivery',def.id],2);
      assert.deepEqual(delivery.local,local);
      assert.equal(delivery.state,'incomplete');
      const [bin,...args]=local.command;
      exec(args,1,bin);
      write('app/service.js',good);
      exec(args,0,bin);
      assert.equal(verify().acceptance,'not-run');
      assert.equal(fs.existsSync(path.join(cwd,'elpis.delivery.cjs')),false);
    }
    fs.unlinkSync(path.join(cwd,def.verify));
    assert.equal(read(['capability','verify',def.id],3).delivery.local.command,null);
  });
});

for(const ai of [true,false]) it('R16 keeps local '+(ai?'agent':'web')+' checks available while formal review is stale',function(){
  this.timeout(20000);
  fixture(ai,({cwd,exec,write,read,def,good})=>{
    const plan=()=>read(['delivery',def.id,'--plan']);
    const snapshot=()=>write('elpis.impact.json',JSON.stringify(read(['capability','snapshot'])));
    write('elpis.delivery.cjs',"require('node:fs').writeFileSync('loaded','yes');module.exports=()=>({revision:'v1'})");
    assert.equal(plan().impact,'absent');
    snapshot();
    assert.equal(plan().impact,'matched');
    const original=fs.readFileSync(path.join(cwd,'elpis.impact.json'),'utf8');
    write('app/new.js',"module.exports=require('./service');");
    write('app/service.js',ai?"module.exports=()=> 'wrong';":"module.exports=(actor,id)=>id;");
    const candidate=plan();
    assert.ok(candidate.candidateCallers.includes('app/new.js'));
    assert.equal(candidate.impact,'stale');
    assert.equal(candidate.acceptance,'not-run');
    assert.ok(!fs.existsSync(path.join(cwd,'loaded')));
    const [bin,...args]=candidate.local.command;
    exec(args,1,bin);
    const report=read(['delivery',def.id],2);
    assert.equal(report.development.impact,'stale');
    write('app/service.js',good);
    exec(args,0,bin);
    assert.equal(read(['delivery',def.id],2).state,'incomplete');
    assert.equal(fs.readFileSync(path.join(cwd,'elpis.impact.json'),'utf8'),original);
    snapshot();
    assert.equal(plan().impact,'matched');
    assert.equal(read(['delivery',def.id],2).state,'incomplete');
    write('elpis.impact.json',original);
    assert.equal(plan().impact,'stale');
  });
});

it('R18 surfaces predecessor candidates and unresolved scope even without an adapter',function(){
  this.timeout(8000);
  fixture(true,({def,write,read,save})=>{
    const parent={...def,id:'resume.read',implementation:'app/prior.js',skills:[]};
    write('app/prior.js','module.exports=value=>value;');
    write('app/service.js',"module.exports=require('./prior');");
    write('elpis.capabilities.json',JSON.stringify([def,parent]));
    for(const plan of [read(['delivery',def.id,'--plan']),read(['delivery',def.id],2).development]){
      assert.equal(plan.handoff.state,'unverified');
      assert.deepEqual(plan.handoff.candidates,[parent.id]);
      assert.ok(plan.gaps.includes('handoff:unreviewed'));
    }
    save();
    const incomplete=read(['delivery',def.id,'--plan']);
    assert.equal(incomplete.handoff.state,'unverified');
    assert.ok(incomplete.gaps.includes('handoff:unverified'));
    assert.deepEqual(incomplete.handoff.candidates,[]);
  });
});
