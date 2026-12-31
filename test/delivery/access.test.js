const assert=require('node:assert/strict');
const {bindCapability}=require('@fsiaonma/elpis/core');
const {assessDelivery}=require('@fsiaonma/elpis/nest');
const denied=subject=>({subject,allowed:false,reads:[],objects:[],fields:[],writes:0,notifications:0});
const policy=[{...denied('hr'),allowed:true,reads:['p1'],objects:['p1'],fields:['name']},denied('other'),denied('anonymous')];
const key={kind:'authorization',rule:'AC-1'};
const plan={id:'profile',checks:[key],gaps:[],requireAccess:true};
function check(observations,value=policy) {
  return assessDelivery(plan,'v1',null,[{...key,id:'profile',revision:'v1',value:observations,count:observations.length,passed:true}],
    ()=>({id:'profile',revision:'v1',reviewer:'team',reviewId:'a',ruleVersion:'v1',expectations:[{...key,value}]}));
}
it('R06 checks caller scope, actual reads, projected fields and denied effects',async()=>{
  const facts=[];
  for(const subject of ['hr','other','anonymous']){
    const reads=[];
    const service=bindCapability({id:'profile'},{
      parse:x=>x.id, authorize:(_,who)=>who==='hr',
      execute:id=>{reads.push(id);return {name:'A',phone:'private'};},present:row=>({name:row.name})
    });
    const output=await service.invoke({id:'p1',subject:'hr'},subject).catch(e=>{
      assert.equal(e.code,'CAPABILITY_FORBIDDEN');
    });
    facts.push({subject,allowed:!!output,reads,objects:output?['p1']:[],fields:Object.keys(output||{}),writes:0,notifications:0});
  }
  assert.equal(check(facts).state,'passed');
  for(const field of Object.keys(policy[0])){
    const partial=structuredClone(facts);
    delete partial[1][field];
    const result=check(partial);
    assert.equal(result.state,'incomplete',field);
    assert.ok(result.gaps.some(g=>g.includes(field)));
  }
  for(const [i,patch] of [[0,{objects:['p2']}],[0,{fields:['name','phone']}],[1,{reads:['p1']}],
    [1,{subject:'hr'}],[1,{allowed:true}],[2,{writes:1}],[2,{notifications:1}],[1,{fields:null,reads:['p1']}]]) {
    const bad=structuredClone(facts);
    Object.assign(bad[i],patch);
    const result=check(bad);
    assert.equal(result.state,'failed');
    assert.doesNotMatch(JSON.stringify(result),/phone|p1|anonymous/);
  }
  assert.equal(check([true],[true]).state,'incomplete');
  assert.equal(check(policy).state,'incomplete');
});
