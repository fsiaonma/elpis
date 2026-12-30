const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const cli=path.join(path.dirname(require.resolve('@fsiaonma/elpis')),'dist/cli.js');
const {populate}=require('../../sdd/part6-delivery/lab/business/install.cjs');
function project(topic,callback){
  const cwd=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'before-edit-'));
  const write=(file,body)=>fs.writeFileSync(path.join(cwd,file),body);
  const read=file=>fs.readFileSync(path.join(cwd,file),'utf8');
  const plan=(query,status=0)=>{
    const result=spawnSync(process.execPath,[cli,'delivery',query,'--plan'],{cwd,encoding:'utf8',timeout:8000});
    assert.equal(result.status,status,result.stderr+result.stdout);
    return JSON.parse(result.stdout);
  };
  try{
    const app=populate(cwd,topic);
    write('package.json',JSON.stringify({scripts:{test:'node --test src/*.test.js',pretest:'exit 42'}}));
    write('elpis.delivery.cjs',"require('node:fs').writeFileSync('executed','')");
    const [def]=JSON.parse(read('elpis.capabilities.json'));
    const save=(...defs)=>write('elpis.capabilities.json',JSON.stringify(defs));
    callback({cwd,plan,read,write,def,save,...app});
    assert.ok(!fs.existsSync(path.join(cwd,'executed')));
  }finally{fs.rmSync(cwd,{recursive:true,force:true})}
}
for(const topic of ['export','knowledge'])for(const known of [true,false]){
  it('R28 '+topic+' finds '+(known?'declared':'unregistered')+' callers before edits',function(){
    this.timeout(20000);
    project(topic,({plan,read,write,def,save,bad})=>{
      const target=known?'src/entry.js':'src/addition.js';
      if(!known)write(target,"exports.use=require('./service');");
      const result=plan(known?def.purpose:target);
      assert.equal(result.id,def.id);
      assert.equal(result.acceptance,'not-run');
      assert.ok(result.candidateCallers.includes(target));
      assert.deepEqual(result.entries,['src/entry.js']);
      assert.equal(result.references.rules,'present');
      assert.equal(result.local.test,def.verify);
      assert.equal(read('src/service.js'),bad);
      if(!known){
        assert.ok(result.gaps.includes('entry:undeclared'));
        assert.equal(plan('src/missing.js',1).error,'CAPABILITY_NOT_FOUND');
      }
      assert.equal(plan('unrelated',1).error,'CAPABILITY_NOT_FOUND');
      save(def,{...def,id:'ambiguous'});
      assert.equal(plan(target,1).error,'AMBIGUOUS_CAPABILITY');
      save(def);
      for(const [field,file] of [['rules','policy.md'],['verify','src/basic.test.js'],['implementation','src/service.js']]){
        const value=def[field];
        def[field]='src/missing.js';
        save(def);
        assert.ok(plan(def.id).gaps.includes(field+':missing'),file);
        def[field]=value;
      }
      def.entries=[];
      save(def);
      assert.ok(plan(def.id).gaps.includes('entry:missing'));
      write('src/entry.js','module.exports=1;');
      if(!known)write(target,'module.exports=1;');
      assert.ok(plan(def.id).gaps.includes('caller:missing'));
    });
  });
}

for(const topic of ['export','knowledge'])it('R29 '+topic+' adds a missing business check from current evidence',function(){
  this.timeout(10000);
  project(topic,({cwd,write,read,plan,def,save,reset,good})=>{
    const rule=read('policy.md').trim().split('\n')[1];
    def.analysis.knowledge=[{category:'business_rule',title:rule}];
    save(def);
    const test=()=>spawnSync(process.execPath,['src/basic.test.js'],{cwd,encoding:'utf8'});
    assert.equal(test().status,0);
    const [feedback]=plan(def.purpose).regressions;
    assert.equal(feedback.rule,rule);
    assert.equal(feedback.line,2);
    assert.equal(feedback.source,'policy.md');
    assert.ok(feedback.callers.includes('src/entry.js'));
    assert.equal(feedback.state,'no-linked-check');
    assert.deepEqual(feedback.command,['npm','test']);
    const add=topic==='export'?`
      const page=require('./page');
      const request=input=>run(actor,input,{owner:id=>id==='a'?'north':'south',
        read(){assert.fail('body')},file(){assert.fail('file')}});
      assert.deepEqual(page.submit(request,['a','b']),[]);
    `:`
      const cache=new Map([['a@1#3','old']]);
      const load=allowed=>run({allowed},{id:'a'},{cache,latest:()=>'a@2#9',read:()=> 'new'});
      assert.equal(load(['a']),'new');
      assert.equal(load([]),null);
    `;
    write(def.verify,read(def.verify)+add);
    const failure=test();
    assert.equal(failure.status,1);
    assert.match(failure.stderr,/ERR_ASSERTION/);
    reset(good);
    assert.equal(test().status,0);
    def.analysis.knowledge.push({category:'business_scenario',title:rule,quote:topic==='export'?'assert.fail(\'file\')':"load(['a'])"});
    save(def);
    assert.equal(plan(def.id).regressions[0].state,'review-linked-check');
    write('policy.md','obsolete');
    assert.deepEqual(plan(def.id).regressions,[]);
  });
});
