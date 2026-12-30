const assert=require('node:assert/strict');
const {checkBooking,diagnose}=require('../../sdd/part6-delivery/lab/notification.cjs');
const rows=require('../../sdd/part6-delivery/sessions/12-results.json');
const storage=require('../../sdd/part6-delivery/sessions/12-storage.json');
const approved={id:'r',person:'a',slot:'9'};
const expected={approved,mode:'success'};
const facts={list:[approved],records:[{...approved,sent:true}],calls:['r'],deliveries:['r']};

it('R02 checks the approved booking and sink, never requires a public sent flag',()=>{
  const check=(patch,mode='success')=>checkBooking({...expected,mode},{...facts,...patch});
  assert.equal(check({}),'passed');
  assert.equal(check({records:undefined}),'unverified');
  assert.equal(check({records:[{...approved,sent:false}]}),'failed');
  assert.equal(check({list:[{...approved,person:'b'}]}),'failed');
  assert.equal(check({records:[{...approved,person:'b',sent:true}]}),'failed');
  assert.equal(check({deliveries:[] }),'failed');
  assert.equal(check({deliveries:['r','r']}),'failed');
  assert.equal(check({calls:['r','r']},'retry'),'passed');
  assert.equal(check({calls:['x','r']},'retry'),'failed');
  assert.equal(check({},'denied'),'failed');
  assert.equal(check({list:[],records:[],calls:[],deliveries:[]},'denied'),'passed');
  for (const mode of ['absent','failed']) assert.equal(check({records:[{...approved,sent:false}],
    calls:mode==='absent'?[]:['r'],deliveries:[]},mode),'passed');
});

it('R02 independently audits the seven affected rounds and detects a substituted artifact',()=>{
  const audit=diagnose(rows,storage.results);
  assert.deepEqual([audit.checked,audit.affected,audit.rechecked],[210,25,7]);
  assert.deepEqual(audit.cascade,{progress:4,'correct-target':3});
  const bad=structuredClone(storage.results);
  bad[0].output=bad[1].output;
  assert.throws(()=>diagnose(rows,bad));
});

it('R02 keeps independent checks running after a broken observer',async()=>{
  const {runChecks}=require('../../sdd/part6-delivery/lab/notification.cjs');
  const results=await runChecks([
    {id:'notify',run:()=>{throw Error('broken observer');}},
    {id:'progress',run:()=> 'passed'},
    {id:'correct-target',run:()=> 'failed'},
    {id:'retry',requires:['notify'],run:()=> assert.fail()}
  ]);
  assert.deepEqual(results,{notify:'evaluation-error',progress:'passed','correct-target':'failed',retry:'blocked'});
});
