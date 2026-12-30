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
