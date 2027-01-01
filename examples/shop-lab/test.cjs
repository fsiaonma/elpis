const assert=require('node:assert/strict');
const test=require('node:test');
const {lookup}=require('./src/web');
const {page}=require('./ops/page');
const {reads}=require('./src/stock');
const south=Object.hasOwn(require('./src/stores'),'south');
const base={actor:'lin',sku:'A1',qty:10,mode:'stock'};
test('the page displays what the clerk must see, even on a matching snapshot',async()=>{
  for(const [actor,n] of south?[['lin',7],['nan',3]]:[['lin',7]]){
    const r=await lookup({...base,actor});
    const html=page(actor,false,{...r,slot:'a',release:'test'},10,'A1');
    assert.match(html,new RegExp('<output>羊角锤，库存 '+n+' 把，还差 '+(10-n)+' 把</output>'));
    assert.doesNotMatch(html,/cost|42 元/);
  }
  assert.match((await lookup({...base,qty:6})).output,/够卖/);
  assert.equal((await lookup({...base,sku:'A2'})).status,404);
  assert.equal((await lookup({...base,qty:0})).status,400);
});
test('guest and cross-shop access denied before reading',async()=>{
  const before=reads();
  for(const mode of ['stock','ask']){
    for(const request of [{actor:'guest'},{warehouse:'south'},{actor:'nan',warehouse:'north'}]){
      assert.equal((await lookup({...base,...request,mode})).status,403);
    }
  }
  assert.equal(reads(),before);
});
test('real assistant reads once as Lin and blocks modifications',async()=>{
  const result=await lookup({...base,mode:'ask'});
  assert.equal(result.output,'A1 库存 7');
  assert.equal(result.reads,1);
  assert.equal(result.record.events[0].scope,'lin:north:read');
  const edit=await lookup({...base,mode:'edit'});
  assert.equal(edit.status,403);assert.equal(edit.reads,0);
});
test('the training order must follow the declared revision',async()=>{
  const order=await lookup({...base,mode:'order'});
  assert.equal(order.output,'A1 库存 7');
  const expected={'store-v1':'wu:north:read','store-v2':'lin:north:read'};
  assert.equal(order.record.events.length,1);
  assert.equal(order.record.events[0].scope,expected[order.record.events[0].revision]);
});
