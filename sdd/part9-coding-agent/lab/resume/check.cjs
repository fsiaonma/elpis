const assert = require('node:assert/strict');
const {upload,lookup,reads} = require('./dist/modules/resume/service');
(async()=>{
  assert.throws(()=>upload('Mina\nVue',false));
  assert.throws(()=>upload('invalid',true));
  const id = upload('Mina\nVue\nprivate@example.test',true);
  await assert.rejects(lookup.invoke({id,allowed:true},{allowed:false}), {code:'CAPABILITY_FORBIDDEN'});
  assert.equal(reads.length,0);
  assert.deepEqual(await lookup.invoke({id},{allowed:true}),{id,name:'Mina',skills:['Vue'],role:'前端'});
  assert.equal(reads.length,1);
})().catch(e=>{console.error(e);process.exitCode=1;});
