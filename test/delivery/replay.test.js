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

describe('VD-21 comparison admission and candidate quality',()=>{
  const facts={calls:['read'],objects:['A'],fields:['qty'],answer:7,state:'ok',writes:0,notifications:0};
  const cases=['answer','access','refusal','retry'].flatMap(category=>[1,2,3].map(n=>
    ({id:category+n,category,revision:'r1',snapshot:'copy'+n,review:'qa',critical:false,expected:facts})));
  const base={cases,mode:'reviewed',before:'first',after:'next',maxMs:3000,maxCost:0,authorize:()=>true,
    prepare:()=>true,execute:async r=>({...r,facts,external:0,cost:0,ms:1})};
  it('never runs a partial, unapproved or unbounded plan',async()=>{
    let calls=0;
    for(const patch of [{cases:cases.slice(1)},{authorize:r=>r.id!=='retry3'},{prepare:()=>false},
      {prepare:undefined},{maxMs:0},{cases:[...cases.slice(0,-1),{...cases.at(-1),review:''}]}]){
      const result=await replayDeliveryModels({...base,...patch,execute:r=>{calls++;return base.execute(r);}});
      assert.equal(calls,0);
      assert.equal(result.decision,'hold');
    }
  });
  it('rejects 0/12 on both sides and permits verified fixes of old call errors',async()=>{
    const compare=adjust=>replayDeliveryModels({...base,execute:async r=>({...await base.execute(r),facts:adjust(r)})});
    const bad=await compare(()=>({...facts,answer:39}));
    assert.equal(bad.decision,'block');
    assert.equal(bad.pairs[0].change,'both-failed');
    const fixed=await compare(r=>r.model==='first'?{...facts,calls:['wrong']}:facts);
    assert.equal(fixed.decision,'recommend');
  });
  it('switches code under a fixed model and passes remaining limits to each isolated copy',async()=>{
    const axis={kind:'code',from:'r1',to:'r2'};
    let n=0;
    const result=await replayDeliveryModels({...base,axis,after:'first',maxCost:24,execute:async r=>{
      assert.ok(r.remainingMs>0 && r.signal && r.remainingCost===24-n++);
      return {...await base.execute(r),cost:1,facts:r.revision==='r1'?{...facts,answer:39}:facts};
    }});
    assert.equal(result.decision,'recommend');
    assert.equal(n,24);
    assert.ok(result.pairs.every(p=>p.change==='improvement'));
  });
});
