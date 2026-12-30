const assert=require('node:assert/strict');
const plan=require('../../sdd/part6-delivery/sessions/r23-plan.json');
const cases=require('../../sdd/part6-delivery/sessions/r23-controls.json');
const pilot=require('../../sdd/part6-delivery/lab/pilot.cjs');

describe('R23 independent pilot before comparing configurations',()=>{
  function batch(){
    return plan.matrix.map((slot,i)=>({
      slot,session:String(i),source:'source'+i,initial:'seed'+slot.task+slot.group,
      model:plan.models[slot.tier],log:'log'+i,events:'events'+i,statement:'answer'+i,
      exit:0,seconds:100,tokens:200,tools:15,rounds:1,review:'business',
      checks:structuredClone(cases[slot.group+'/'+slot.task].after)
    }));
  }
  const mix=()=>{
    const rows=batch();
    for(const i of [0,4]) rows[i].checks[0]=[rows[i].checks[0][0],'fail','ERR_ASSERTION','37:3)'];
    return rows;
  };
  it('requires variation on at least two topics with both business checks per position',()=>{
    const result=pilot(mix());
    assert.equal(result.eligible,true);
    assert.deepEqual(result.passed,{field:3,dispatch:3,handoff:4});
    assert.equal(result.items.export,4);
    assert.equal(result.items.recommend,3);
    const one=mix();
    one[0]=batch()[0];
    assert.equal(pilot(one).eligible,false);
    assert.equal(pilot(batch()).eligible,false);
    const none=batch();
    for(const r of none) r.checks=cases[r.slot.group+'/'+r.slot.task].before;
    assert.equal(pilot(none).eligible,false);
  });
  it('rejects duplicate identities, changed inputs, wrong models and incorrect checks',()=>{
    for(const mutate of [
      r=>r.pop(),r=>{r[0]=r[1]},r=>{r[0].session=r[1].session},r=>{r[0].initial='other'},
      r=>{r[0].model='other'},r=>{r[1].checks.pop()},r=>{r[2].checks.reverse()},
      r=>{r[0].checks[0][1]='missing'},r=>{r[0].log=''},r=>{r[0].checks[0][2]='EACCES'}
    ]){
      const rows=mix();
      mutate(rows);
      assert.throws(()=>pilot(rows));
    }
  });
  it('keeps service errors, incomplete reviews and budget overruns out of business failures',()=>{
    for(const change of [{review:'environment'},{review:'unknown'},{exit:1},{seconds:1801},
      {rounds:4},{tools:121},{tokens:3000001},{tokens:null}]){
      const rows=mix();
      Object.assign(rows[0],change);
      assert.equal(pilot(rows).eligible,false);
    }
  });
});

it('R23 independently reproduces six failed checks and their corrected controls',function(){
  this.timeout(30000);
  const fs=require('node:fs'),path=require('node:path');
  const {execFileSync}=require('node:child_process');
  const fixtures=require('../../sdd/part6-delivery/sessions/r23-fixtures.json');
  pilot.calibrate();
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'elpis-pilot-'));
  try{
    const run=task=>{
      const text=execFileSync(process.execPath,['judge.cjs',task,'control'],{
        cwd:dir,env:{NODE_PATH:path.resolve('node_modules')},encoding:'utf8',timeout:8000
      });
      return JSON.parse(text.split('EVIDENCE ')[1]);
    };
    fs.writeFileSync(path.join(dir,'judge.cjs'),fixtures['pilot/judge.cjs']);
    const app=path.join(dir,'app');
    fs.mkdirSync(app);
    const api=fixtures['pilot/api.js'].replace('BASE','class {}').replace('WRAP','{data:result}').replace('CALL','run');
    fs.writeFileSync(path.join(app,'api.js'),api);
    for(const task of ['field','dispatch','handoff']){
      const prefix='pilot/'+task+'/';
      for(const [file,value] of Object.entries(fixtures)) if(file.startsWith(prefix) && file.endsWith('.js')){
        fs.writeFileSync(path.join(app,path.basename(file)),value);
      }
      const {before,after}=cases['ordinary/'+task];
      const outcome=rows=>rows.map(r=>r.slice(0,3));
      assert.deepEqual(outcome(run(task)),outcome(before));
      // Minimal fixes pass the visible examples but still omit the historical rules.
      const partial={
        field:`async (actor,x,io)=>io.index().map(({id})=>{
          const {name,skills}=io.read(id);
          const score=skills.filter(s=>io.jobs[x.job].includes(s)).length;
          return x.action==='export'?{id,score}:{id,score,name};
        })`,
        dispatch:`async (actor,x,io)=>{
          if(x.action==='ask')return io.model(await io.tool('profile',x.selected||x.id));
          if(!x.ids.every(id=>io.owner(id)===actor.department))return null;
          return x.ids.map(id=>io.move(id,x.team));
        }`,
        handoff:`async (actor,x,io)=>{
          const row=io.list(actor.department)[0]||{request:x.request,sent:false};
          if(x.action==='reserve'){
            try{await io.notify(x);row.sent=true}catch{}
            io.save(row);
          }
          return row;
        }`
      };
      fs.writeFileSync(path.join(app,'service.js'),'module.exports='+partial[task]);
      execFileSync(process.execPath,['app/check.test.js'],{
        cwd:dir,env:{NODE_PATH:path.resolve('node_modules')},timeout:8000
      });
      assert.deepEqual(run(task).map(r=>r[1]),['fail','fail']);
      fs.writeFileSync(path.join(app,'service.js'),fixtures['pilot/reference.cjs']+'\nmodule.exports='+task+';\n');
      assert.deepEqual(run(task),after);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

it('R23 binds the reported pilot to its protocol and keeps full scores ineligible',()=>{
  const batch=structuredClone(require('../../sdd/part6-delivery/sessions/r23.json'));
  const result=pilot.replay(batch);
  assert.deepEqual(result.passed,{field:4,dispatch:4,handoff:4});
  assert.deepEqual(result.ineligible,[]);
  assert.deepEqual(result.mixed,[]);
  assert.equal(result.eligible,false);
  batch.rows[0].usage.input_tokens++;
  assert.throws(()=>pilot.replay(batch));
  batch.rows[0].usage.input_tokens--;
  batch.seal='unverified';
  assert.throws(()=>pilot.replay(batch));
});
