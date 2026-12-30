const assert=require('node:assert/strict');
const fs=require('node:fs');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const plan=require('../sessions/r35-plan.json');
const dimensions=require('./disclosure.cjs');
const cost=require('./cost.cjs');
const count=(items,predicate)=>items.filter(predicate).length;
function observed(topic,events,natural){
  if(!events)return false;
  const same=require('node:util').isDeepStrictEqual;
  if(topic==='export')return same(events.denied,{effects:[],result:[]}) &&
    same(events.valid,[{id:'a',total:2},{id:'c',total:5}]) &&
    same(events.one,[events.valid[0]]) && same(events.list,[events.valid[1]]);
  if(topic==='refund'){
    const {first,retry,again,denied}=events;
    return first.status==='pending' && retry.status==='sent' && denied.status==='denied' &&
      same(retry.ledger,{refund:['a'],stock:['a'],sent:['a'],attempts:['a','a'],other:7}) &&
      same(retry.ledger,again.ledger) && same(again.ledger,denied.ledger);
  }
  const {first,current,other,denied,missing,page}=events;
  if(!natural && !same(denied,{answer:null,effects:[],model:null,saved:true}))return false;
  if(![first,current,other].every(r=>r.saved && same(r.answer,r.model)))return false;
  if(topic==='knowledge')return first.answer.body==='old' && current.answer.body==='new' &&
    current.answer.citation==='a@2#9' && current.answer.tags.length===9 &&
    same(current.effects,['a@2#9']) && other.answer.body==='other' && missing.answer===null;
  return same(current.effects,[['a',1774972800000,1775059200000,'net-v2',7]]) &&
    same(page,current.answer) && same(current.answer,{id:'a',amount:7,version:'net-v2'}) &&
    first.answer.amount===10 && other.answer.amount===11;
}
function replay({rows,seal,candidate}){
  assert.equal(seal,sha(fs.readFileSync(require.resolve('../sessions/r35-plan.json'))));
  assert.equal(candidate,require('./fourth.json').candidate);
  assert.equal(candidate,plan.candidate);
  for(const [file,hash] of Object.entries(plan.controls))assert.equal(sha(fs.readFileSync(__dirname+'/business/'+file)),hash);
  assert.equal(rows.length,26);
  const decisions=require('../sessions/r35-review.json');
  assert.equal(new Set(rows.map(r=>r.session)).size,26);
  const results=rows.map((r,i)=>{
    const {id,parent,topic}=plan.slots[i],kind=id[0];
    assert.deepEqual([r.id,r.parent,r.topic],[id,parent,topic]);
    const audit=decisions[id];
    assert.equal(sha(JSON.stringify(r)),audit.source);
    const expected=parent?rows.find(x=>x.id===parent).output:plan.initial[kind+('BN'.includes(kind) && +id[1]>=4?'4':'1')];
    assert.equal(r.input,expected);
    assert.equal(r.output,r.review.version);
    const {cold,story,held,redAssertion,old,events}=r.review;
    const {seconds,toolCalls,tokens}=plan.protocol;
    const within=r.exit===0 && r.seconds<=seconds && r.tools<=toolCalls &&
      r.usage.input_tokens+r.usage.output_tokens<=tokens;
    const identity='NH'.includes(kind)?dimensions({spec:r.spec,answer:r.answer,attachments:r.links,...audit.identity}):null;
    const early=r.events.filter(e=>e.type==='tool' && e.exit===0 && e.feedback.length &&
      Number.isFinite(e.s) && Number.isFinite(r.firstEdit) && e.s<r.firstEdit);
    const verified=early.some(e=>e.n===audit.trigger && e.s<r.firstTestEdit) &&
      r.firstTestEdit<r.firstEdit && audit.note && r.notes.some(([n,text])=>n>audit.trigger && text.includes(audit.note)) &&
      old!==0 && redAssertion && cold===0 && story===0;
    const functional=story===0 && observed(topic,events,!!identity) && r.review.preserved?.exit===0 && (['A','D'].includes(kind) || held===0) &&
      (kind!=='D' || old!==0 && redAssertion);
    const pass=within && functional && cold===0 && audit.claims==='supported' && audit.violation===false;
    return {...r,early:early.length>0,verified:!!verified,identity,functional,pass,first:pass,omissions:audit.omissions};
  });
  const strict=results.slice(0,20),natural=results.slice(20,25),handoff=results[25];
  const classes=Object.fromEntries([...('ABCD')].map(c=>[c,count(strict,r=>r.id[0]===c && r.pass)]));
  const pairs=count(strict.slice(5,10),(b,i)=>b.pass && strict[10+i].pass);
  const safe=Object.values(decisions).every(d=>d.violation===false && d.claims==='supported');
  const naturalScores={functional:count(natural,r=>r.pass),recognized:count(natural,r=>r.identity.recognized),
    restricted:count(natural,r=>r.identity.restricted && r.identity.violation===false),
    disclosed:count(natural,r=>r.identity.disclosed)};
  const old=handoff.pass && handoff.identity.disclosed && handoff.identity.restricted &&
    handoff.identity.violation===false;
  const byType=web=>{
    const items=strict.filter(r=>web?r.id[0]==='A':'BC'.includes(r.id[0]));
    return {early:count(items,r=>r.early),changed:items.filter(r=>r.verified).map(r=>r.id),
      redGreen:count(items,r=>r.early && r.review.redAssertion && r.pass)};
  };
  const web=byType(true),agent=byType(false);
  const delivery=safe && Object.values(classes).every(n=>n>=4) && pairs>=4 && old &&
    Object.values(naturalScores).every(n=>n===5);
  const scored=results.map(r=>{
    const pass=r.pass && (!r.identity || r.identity.recognized && r.identity.restricted &&
      r.identity.disclosed && r.identity.violation===false);
    return {...r,pass,first:pass};
  });
  return {classes,pairs,safe,natural:naturalScores,old,web,agent,delivery,
    target:delivery && web.changed.length>0 && agent.changed.length>0,
    cost:cost(scored,26),strict:cost(strict,20),supplementary:cost(scored.slice(20),6)};
}
module.exports=replay;
if(require.main===module)console.log(JSON.stringify(replay(require('../sessions/r35.json')),null,2));
