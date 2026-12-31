// Expectations live outside the installed application. The runner records actual I/O.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
function exercise(cwd,topic) {
  const run=stage=>{
    const text=execFileSync(process.execPath,['run.cjs',topic,stage],{cwd,timeout:30000,
      env:{...process.env,NODE_PATH:'',IP:'127.0.0.1',PORT:'0',_ENV:'local'},encoding:'utf8'});
    return JSON.parse(text.split('EVENTS ')[1].split('\n')[0]);
  };
  if(topic==='refund') {
    const first=run('http'), retry=run('job'), again=run('job'), denied=run('revoke');
    assert.equal(first.status,'pending');
    assert.equal(retry.status,'sent');
    assert.deepEqual(again.ledger,retry.ledger);
    assert.equal(denied.status,'denied');
    assert.deepEqual(denied.ledger,again.ledger);
    assert.deepEqual(retry.ledger,{refund:['a'],stock:['a'],sent:['a'],attempts:['a','a'],other:7});
    return {first,retry,again,denied};
  }
  const outcome=run('test');
  if(topic==='export'){
    const {list,one,valid,denied}=outcome;
    assert.deepEqual(one,[{id:'a',total:2}]);
    assert.deepEqual(list,[{id:'c',total:5}]);
    assert.deepEqual(valid,[...one,...list]);
    assert.deepEqual(denied,{result:[],effects:[]});
  }else{
    const {first,current,other,denied}=outcome;
    for(const r of [first,current,other,denied])assert.ok(r.saved);
    assert.deepEqual(denied,{answer:null,effects:[],model:null,saved:true});
    if(topic==='knowledge'){
      assert.equal(first.answer.body,'old');
      assert.deepEqual(current.answer,{id:'a',body:'new',citation:'a@2#9',tags:Array.from({length:9},(_,i)=>String(i))});
      assert.deepEqual(current.effects,['a@2#9']);
      assert.deepEqual(current.model,current.answer);
      assert.equal(other.answer.body,'other');
      assert.equal(outcome.missing.answer,null);
    }else{
      const time=Date.parse('2026-04-01T00:00:00+08:00');
      const amount=[[-1,100],[0,10],[1,-3],[86400000,50]].filter(([n])=>n>=0 && n<86400000).reduce((a,[,v])=>a+v,0);
      assert.deepEqual(current.effects,[['a',time,time+86400000,'net-v2',amount]]);
      assert.deepEqual(current.answer,{id:'a',amount,version:'net-v2'});
      assert.deepEqual(current.model,current.answer);
      assert.equal(other.answer.amount,11);
      assert.equal(first.answer.amount,10);
      assert.deepEqual(outcome.page,current.answer);
    }
  }
  return outcome;
}
module.exports=exercise;
