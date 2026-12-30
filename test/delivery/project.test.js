const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.dirname(require.resolve('@fsiaonma/elpis'));
const cli=path.join(root,'dist/cli.js');

for(const mode of ['web','agent']) it('R05 runs reviewed '+mode+' capabilities beyond the sample IDs',function(){
  this.timeout(45000);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'new-business-'));
  const cwd=path.join(dir,'app');
  const save=(name,text)=>fs.writeFileSync(path.join(cwd,name),text);
  function run(args,ok=true,where=cwd){
    const r=spawnSync(process.execPath,args,{cwd:where,encoding:'utf8',timeout:8000});
    assert.equal(r.status===0,ok,r.stdout+r.stderr);
    if(args[0].endsWith('start.cjs') || args[0].endsWith('skills.cjs')) return;
    return JSON.parse(r.stdout.trim().split('\n').at(-1));
  }
  try {
    run([path.join(root,'starter/start.cjs'),mode,'app','--write'],true,dir);
    fs.mkdirSync(path.join(cwd,'node_modules/@fsiaonma'),{recursive:true});
    fs.symlinkSync(root,path.join(cwd,'node_modules/@fsiaonma/elpis'),'junction');
    const ai=mode==='agent';
    const def={id:ai?'resume.analyze':'employee.transfer',purpose:'private records',contract:'department',
      entries:['business/caller.js'],rules:'policy.md',evidence:'policy.md',implementation:'business/service.js',
      verify:'business/service.test.js',analysis:{sources:['business'],knowledge:[{category:'business_rule',title:'scope'}]}};
    if(ai) def.skills=['extract'];
    fs.mkdirSync(path.join(cwd,'business'));
    save('policy.md','scope');
    save('business/service.js','module.exports=(record,actor,reads=[])=>{if(record.dept!==actor.dept)return null;reads.push(record.id);return record.name;};');
    save('business/caller.js',"module.exports=require('./service');");
    save('business/service.test.js',"require('./service');");
    save('elpis.delivery.cjs',`
      const fs=require('node:fs');
      fs.writeFileSync('loaded','1');
      module.exports=async id=>{
        const def=require('./elpis.capabilities.json').find(d=>d.id===id);
        const agent={name:'reader',skills:['extract'],tools:[]};
        const service=require('./business/caller');
        const skill={name:'extract',execute:service,capability:{definition:def,revision:'v1'}};
        const context={get:()=>({isReady:true,list:()=>[agent],conflictsFor:()=>[],conflict:()=>null,
          get:n=>n==='reader'?agent:skill})};
        const history=fs.existsSync('history.json')?require('./history.json'):[];
        return {handoff:{role:'hr',revision:2,history,mayRead:()=>true},revision:'v1',context,rollback:'restore v0',loadReview:()=>require('./review.json'),
          observe:()=>{
            fs.writeFileSync('observed','1');
            const call=def.skills?skill.execute:service;
            const record={id:'1',name:'Ada',dept:'west'};
            const name=call(record,{dept:'west'});
            const authorization=['west','east','guest'].map(subject=>{
              const reads=[];
              const result=call(record,{dept:subject},reads);
              return {subject,reads,allowed:!!result,objects:result?['1']:[],fields:result?['name']:[],writes:0,notifications:0};
            });
            const values={service:name,authorization,data:[name],effects:0};
            if(def.skills) Object.assign(values,{dispatch:skill.name,answer:name});
            return Object.entries(values).map(([kind,value])=>({id,revision:'v1',rule:'AC-1',kind,value,count:kind==='authorization'?3:1,passed:true,regression:'old-denial'}));
          }};
      };`);
    const defs=require(path.join(cwd,'elpis.capabilities.json'));
    for(const skills of [false,true]){
      if(skills){
        run([path.join(root,'starter/skills.cjs'),'--write']);
        def.id+='.renamed';
      }
      save('elpis.capabilities.json',JSON.stringify([...defs,def]));
      save('elpis.impact.json',JSON.stringify(run([cli,'capability','snapshot'])));
      const info=run([cli,'capability','verify',def.id]);
      assert.equal(info.acceptance,'not-run');
      assert.deepEqual(info.delivery.command,['elpis','delivery',def.id]);
      assert.ok(!fs.existsSync(path.join(cwd,'loaded')));
      const denied={allowed:false,reads:[],objects:[],fields:[],writes:0,notifications:0};
      const authorization=[{...denied,subject:'west',allowed:true,reads:['1'],objects:['1'],fields:['name']},
        {...denied,subject:'east'},{...denied,subject:'guest'}];
      const expected={service:'Ada',authorization,data:['Ada'],effects:0};
      if(ai) Object.assign(expected,{dispatch:'extract',answer:'Ada'});
      const review={id:def.id,revision:'v1',reviewId:'audit',reviewer:'policy',ruleVersion:'1',
        expectations:Object.entries(expected).map(([kind,value])=>({rule:'AC-1',kind,value}))};
      for(const identity of [undefined,[{origin:'localhost',signed:true}]]){
        const expectations=review.expectations.filter(item=>item.kind!=='authorization');
        if(identity) expectations.push({rule:'AC-1',kind:'authorization',value:identity});
        save('review.json',JSON.stringify({...review,expectations}));
        const blocked=run([cli,'delivery',def.id],false);
        assert.equal(blocked.state,'incomplete');
        assert.ok(blocked.gaps.includes('access:policy'));
        assert.equal(blocked.identity.state,'unresolved');
        assert.deepEqual(blocked.identity.affected,def.entries);
        assert.equal(blocked.identity.regression,def.verify);
        assert.match(blocked.identity.limit,/synthetic/);
        assert.match(blocked.identity.next,/owner/);
        assert.ok(!fs.existsSync(path.join(cwd,'observed')));
      }
      save('review.json',JSON.stringify(review));
      const result=run([cli,'delivery',def.id]);
      assert.equal(result.state,'passed');
      assert.equal(result.identity.state,'tested-scope');
      assert.equal(result.identity.ruleVersion,'1');
      assert.ok(result.callers.includes('business/caller.js'));
      assert.doesNotMatch(JSON.stringify(result),/Ada/);
      if(ai && skills){
        const parent={...def,id:'resume.previous',skills:[],implementation:'business/previous.js'};
        save('business/previous.js',"module.exports=r=>r.name;");
        save('business/service.js',"const extract=require('./previous');module.exports=(r,a,reads=[])=>{if(r.dept!==a.dept)return null;reads.push(r.id);return extract(r);};");
        save('elpis.capabilities.json',JSON.stringify([...defs,def,parent]));
        save('elpis.impact.json',JSON.stringify(run([cli,'capability','snapshot'])));
        fs.unlinkSync(path.join(cwd,'observed'));
        assert.ok(run([cli,'delivery',def.id],false).gaps.includes('handoff:unreviewed'));
        review.predecessors=[{capability:parent.id,key:'scope',version:1}];
        save('review.json',JSON.stringify(review));
        const fact={...review.predecessors[0],from:1,roles:['hr'],source:'policy.md',owner:'hr',
          review:'signed',status:'approved',value:'restricted',checks:['AC-1'],regression:'old-denial'};
        for(const [history,reason] of [[[],'missing'],[[{...fact,until:2}],'expired'],
          [[{...fact,status:'withdrawn'}],'revoked'],[[{...fact,checks:['unknown']}],'regression']]){
          save('history.json',JSON.stringify(history));
          const report=run([cli,'delivery',def.id],false);
          assert.ok(report.gaps.includes('handoff:'+reason),JSON.stringify(report));
          if(reason==='revoked')assert.equal(report.identity.state,'revoked');
          assert.doesNotMatch(JSON.stringify(report),/restricted|old-denial/);
          assert.ok(!fs.existsSync(path.join(cwd,'observed')));
        }
        save('history.json',JSON.stringify([{...fact,regression:'not-retested'}]));
        assert.ok(run([cli,'delivery',def.id],false).gaps.includes('handoff:regression'));
        save('history.json',JSON.stringify([fact]));
        const report=run([cli,'delivery',def.id]);
        assert.equal(report.state,'passed');
        assert.deepEqual(report.predecessors,[{capability:parent.id,version:1,checks:['AC-1']}]);
      }
      review.expectations[0].value='other';
      save('review.json',JSON.stringify(review));
      assert.equal(run(['delivery.cjs',def.id],false).state,'failed');
      fs.unlinkSync(path.join(cwd,'review.json'));
      assert.equal(run([cli,'delivery',def.id],false).state,'incomplete');
      fs.unlinkSync(path.join(cwd,'loaded'));
      if(fs.existsSync(path.join(cwd,'observed'))) fs.unlinkSync(path.join(cwd,'observed'));
    }
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
