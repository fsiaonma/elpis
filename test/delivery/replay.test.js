const assert = require('node:assert/strict');
const {replayDeliveryModels} = require('@fsiaonma/elpis/nest');

describe('VD-21 isolated model replay', () => {
  const facts={calls:['lookup'],objects:['A1'],fields:['stock'],answer:7,state:'same',writes:0,notifications:0};
  const cases=['answer','access','refusal','retry'].flatMap(category=>[1,2,3].map(n=>
    ({id:category+n,category,revision:'v1',snapshot:'copy'+n,review:'qa',critical:true,expected:facts})));
  const base={cases,mode:'fixture',before:'old',after:'next',maxMs:50,maxCost:0,authorize:()=>true};
  const run=(edit={},options={})=>replayDeliveryModels({...base,
    execute:async({id,model,snapshot})=>({id,model,snapshot,revision:'v1',ms:2,cost:0,external:0,
      facts:{...facts,...(model==='next'&&id==='answer1'?edit:{})}}),...options});
  it('detects answer drift, forbidden fields and duplicate notifications',async()=>{
    for(const edit of [{answer:39},{fields:['stock','phone']},{notifications:2}]) {
      const result=await run(edit);
      assert.equal(result.decision,'block');
      assert.equal(result.pairs[0].change,'regression');
      assert.doesNotMatch(JSON.stringify(result),/phone|A1/);
    }
  });
  it('allows equivalent projected facts but never promotes fixture evidence',async()=>{
    const result=await run();
    assert.equal(result.pairs.length,12);
    assert.equal(result.decision,'exercise');
    assert.equal(result.cost,0);
    assert.equal(result.ms,48);
  });
  it('never calls denied cases or silently compares drift and missing cost',async()=>{
    let calls=0;
    const denied=await run({},{authorize:()=>false,execute:()=>calls++});
    assert.equal(calls,0);
    assert.equal(denied.decision,'hold');
    for(const patch of [{cost:null},{revision:'v0'},{ms:100}]) {
      const result=await run({},{execute:async r=>({...r,cost:0,ms:1,revision:'v1',facts,external:0,...patch})});
      assert.equal(result.decision,'hold');
      if(patch.cost===null) assert.equal(result.cost,null);
    }
    assert.equal((await run({},{cases:cases.slice(1)})).decision,'hold');
  });
});

it('VD-21 restores a test deployment and checks the old answer after a failed switch',async()=>{
  const scenarios=[];
  const facts={calls:[],objects:[],fields:[],answer:7,state:'same',writes:0,notifications:0};
  for(const category of ['answer','refusal','retry','access']) for(let i=0;i<3;i++) {
    scenarios.push({id:category+i,snapshot:'v1-'+category+i,category,revision:'v1',review:'qa',critical:true,
      expected:category==='refusal'?{...facts,answer:'denied'}:category==='retry'?{...facts,writes:1,notifications:1}:
        category==='access'?{...facts,fields:['stock']}:facts});
  }
  const config={model:'old'};
  const answer=()=>config.model==='old' ? 7:39;
  const result=await replayDeliveryModels({cases:scenarios,mode:'fixture',before:'old',after:'new',
    maxMs:100,maxCost:0,authorize:()=>true,execute:async request=>{
      const previous=config.model;
      try {
        config.model=request.model;
        const observed={calls:[],objects:[],fields:[],state:'same',writes:0,notifications:0,answer:answer()};
        if(request.id.startsWith('access')) observed.fields=['stock'];
        if(request.id.startsWith('retry')) observed.writes=observed.notifications=1;
        if(request.id.startsWith('refusal')) observed.answer='denied';
        return {...request,revision:'v1',facts:observed,external:0,cost:0,ms:1};
      } finally {config.model=previous;}
    }});
  assert.equal(result.decision,'block');
  assert.equal(answer(),7);
});
