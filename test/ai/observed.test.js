const assert=require('node:assert/strict');
const {observeToolResult}=require('../../dist/ai/runtime/langgraph/compact-tool-result');
const skills=['Vue TypeScript JavaScript CSS HTML React Git','项目：负责Vue TypeScript JavaScript CSS HTML React Git系统开发与测试',
  'Vue','React','JavaScript','TypeScript','HTML','CSS','Git'];
const observe=(value,options)=>JSON.parse(observeToolResult(true,value,null,options));
function answer(message){
  const list=message.result?.skills;
  return message.ok && message.observation==='complete' && Array.isArray(list) && list.every(x=>typeof x==='string')?
    list.join('、'):'缺少完整列表';
}
describe('R27 model observation contract',()=>{
  it('reproduces N3 and handles both sides of the eight-item boundary',()=>{
    const raw={skills};
    assert.throws(()=>observe(raw).result.skills.slice(0,8),/slice is not a function/);
    assert.equal(answer(observe(raw,{includeStatus:true})),'缺少完整列表');
    assert.equal(answer(observe(raw,{includeStatus:true,compact:false,maxPayloadLength:1000})),skills.join('、'));
    assert.equal(answer(observe({skills:skills.slice(0,8)},{includeStatus:true})),skills.slice(0,8).join('、'));
  });
  for(const [name,value,expected] of [
    ['zero',[],'complete'],['one',[1],'complete'],['eight',skills.slice(0,8),'complete'],
    ['nine',skills,'summary'],['large',Array(1000).fill(1),'summary'],['nested',{items:[skills]},'summary'],
    ['payload',Object.fromEntries(Array.from({length:100},(_,i)=>['f'+i,'s'.repeat(50)])),'truncated']
  ])it(name+' preserves legacy payloads and marks the visible form on request',()=>{
    const legacy=observe(value);
    const {observation,...payload}=observe(value,{includeStatus:true});
    assert.deepEqual(payload,legacy);
    assert.equal(observation,expected);
    const full=observe(value,{includeStatus:true,compact:false,maxPayloadLength:32000});
    assert.equal(full.observation,'complete');
    assert.deepEqual(full.result,value);
    assert.equal(observe(value,{includeStatus:true,compact:false,maxPayloadLength:10}).observation,'truncated');
  });
  it('marks silent projections and never returns dropped values or alters error policy',()=>{
    const data={raw_text:'private',rows:Array.from({length:25},(_,i)=>({id:String(i)}))};
    const output=observe(data,{includeStatus:true});
    assert.equal(output.observation,'summary');
    assert.doesNotMatch(JSON.stringify(output),/private/);
    assert.equal(observeToolResult(false,null,data,{includeStatus:true,compact:false}),observeToolResult(false,null,data));
  });
});

it('R27 passes status through the Agent Loop and keeps the authorized raw step separate',async()=>{
  const {call,final,createOrchestrator,toolMessages}=require('./_harness');
  const {orchestrator,planCalls}=createOrchestrator({
    agents:{reader:{skills:['tags'],tools:[],script:[call('skill','tags',{}),final('缺少完整列表')]}},
    skills:[{name:'tags',description:'tags',inputSchema:{},result:{includeStatus:true},execute:async()=>({skills})}]
  });
  const result=await orchestrator.run('reader','query');
  const [message]=toolMessages(planCalls[1]).map(s=>JSON.parse(s));
  assert.equal(message.observation,'summary');
  assert.equal(answer(message),result.output);
  assert.deepEqual(result.steps.find(s=>s.type==='skill').result.skills,skills);
});
