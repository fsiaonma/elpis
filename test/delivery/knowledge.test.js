const assert = require('node:assert/strict');
const {readDeliveryKnowledge} = require('@fsiaonma/elpis/nest');

describe('VD-20 approved business knowledge', () => {
  const fact={capability:'recommend',key:'scope',version:1,from:1,until:3,roles:['hr','viewer'],
    value:'department',source:'policy#1',owner:'hr',review:'signed-1',status:'approved',checks:['scope']};
  const phone={...fact,key:'phone',value:'hidden',until:2};
  const rows=[fact,phone,{...phone,version:2,from:2,until:3,value:'masked',replaces:1},
    {...fact,key:'approval',roles:['hr'],value:'required'}];
  const read=(revision,role,history=rows,access=()=>true)=>readDeliveryKnowledge(
    {capability:'recommend',revision,role,keys:['scope','phone','approval']},history,access);
  it('reads each revision and identity without returning hidden history',()=>{
    for(const rev of [1,2]) for(const role of ['hr','viewer']){
      const {facts,gaps}=read(rev,role);
      assert.equal(facts.find(f=>f.key==='phone').value,rev===1?'hidden':'masked');
      assert.equal(facts.length,role==='hr'?3:2);
      if(role==='viewer') assert.deepEqual(gaps,['approval']);
    }
  });
  it('blocks stale, replaced, revoked, pending, conflicting and inaccessible facts',()=>{
    for(const patch of [{until:1},{status:'withdrawn'},{status:'pending'},{review:''}]) {
      assert.equal(read(2,'hr',[{...fact,...patch}]).facts.length,0);
    }
    assert.equal(read(1,'hr',[fact,{...fact,value:'all'}]).facts.length,0);
    assert.equal(read(2,'hr',rows,()=>false).facts.length,0);
    assert.equal(read(2,'hr',rows.filter(f=>f.key!=='phone')).facts.some(f=>f.key==='phone'),false);
    assert.doesNotMatch(JSON.stringify(read(2,'hr')),/hidden/);
  });
});
