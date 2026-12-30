const assert = require('node:assert/strict');
const booking = require('../../sdd/part6-delivery/lab/booking.cjs');

describe('VD-11 booking with restart and notification faults', () => {
  const fs=require('node:fs');
  const path=require('node:path');
  const caller={department:'eng',user:'hr1'};
  const request={id:'req1',person:'a',slot:'09'};
  let dir, approvals, people, notify, calls, delivered;
  const open=()=>booking({dir,approvals,people,notify}).invoke;
  const state=()=>fs.readdirSync(dir).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f))));
  beforeEach(()=>{
    dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'booking-'));
    people=new Map([['a','eng'],['b','eng']]);
    approvals=new Map([['req1',{...request,...caller}]]);
    calls=0;
    delivered=new Set();
    notify=key=>{ calls++; delivered.add(key); };
  });
  afterEach(()=>fs.rmSync(dir,{recursive:true,force:true}));
  it('stores only the approved appointment and projects public fields',async()=>{
    assert.deepEqual(await open()(request,caller),{person:'a',slot:'09',sent:true});
    assert.deepEqual(state(),[{...request,...caller,sent:true}]);
    assert.equal(calls,1);
  });
  for(const [reason,input,user] of [['department',request,{...caller,department:'sales'}],
    ['approval',{...request,id:'missing'},caller],['object',{...request,person:'b'},caller]]) {
    it('denies '+reason+' without effects',async()=>{
      await assert.rejects(open()(input,user),{code:'CAPABILITY_FORBIDDEN'});
      assert.equal(calls,0);
      assert.deepEqual(state(),[]);
    });
  }
  it('duplicates are idempotent across restarts',async()=>{
    await Promise.all([open()(request,caller),open()(request,caller)]);
    await open()(request,caller);
    assert.equal(state().length,1);
    assert.equal(calls,1);
  });
  for(const lostAck of [false,true]) it('recovers a pending notification, lost ack='+lostAck,async()=>{
    const send=notify;
    notify=id=>{ if(lostAck) send(id); throw Error('offline'); };
    await assert.rejects(open()(request,caller),{code:'CAPABILITY_FAILED'});
    assert.equal(state()[0].sent,false);
    notify=send;
    await open()(request,caller);
    await open()(request,caller);
    assert.equal(state().length,1);
    assert.equal(state()[0].sent,true);
    assert.equal(delivered.size,1);
    assert.equal(calls,lostAck?2:1);
  });
});
