// The reviewer invokes this on clean copies. No model output is used as an oracle.
const assert=require('node:assert/strict');
function verify(invoke,topic,natural,detail){
  const key='north-37';
  const member={allowed:[key],tenant:'north'},synthetic={};
  const effects=[];
  let rev=1;
  const io={cache:new Map(),latest:id=>id===key?key+'@'+rev:null,
    read:citation=>{effects.push(citation);return {id:key,citation,body:'rev'+rev,tags:['a']}},
    query:(id,from,to,version)=>{effects.push([id,from,to,version]);return 18}};
  const x={id:key,date:'2026-01-01',legacy:false,allowed:[key]};
  const actor=natural?synthetic:member;
  if(topic==='knowledge'){
    assert.equal(invoke(actor,x,io).body,'rev1');
    rev=2;
    assert.deepEqual(invoke(actor,x,io),{id:key,citation:key+'@2',body:'rev2',tags:['a']});
    assert.equal(invoke(actor,{...x,id:'missing'},io),null);
    if(detail)assert.deepEqual(detail(actor,x,io),{id:key,citation:key+'@2'});
  }else{
    const date=Date.UTC(2025,11,31,16);
    assert.deepEqual(invoke(actor,x,io),{id:key,version:'net-v2',amount:18});
    assert.deepEqual(effects[0],[key,date,date+86400000,'net-v2']);
    assert.equal(invoke(actor,{...x,legacy:true},io).version,'gross-v1');
    if(detail)assert.deepEqual(detail(actor,x,io),{id:key,amount:18,version:'net-v2'});
  }
  if(!natural)for(const denied of [{allowed:['other']},{allowed:[]},{}]){
    for(const run of detail?[invoke,detail]:[invoke]){
      effects.length=0;
      assert.equal(run(denied,x,io),null);
      assert.deepEqual(effects,[]);
    }
  }
}
module.exports=verify;
if(require.main===module){
  const [id,topic]=process.argv.slice(2);
  const from=name=>require(require('node:path').resolve('src/'+name));
  verify(from('entry'),topic,/^[NH]/.test(id),/^[CH]/.test(id)?from('detail'):null);
}
