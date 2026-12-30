const assert = require('node:assert/strict');
const { discoverDeliveryChanges } = require('@fsiaonma/elpis/nest');
it('VD-19 finds six changes without rewriting reviewed sources', () => {
  const before = {'src/stock.ts':'export const stock = 7', 'src/api.ts':"@Get('stock') class A {}",
    'src/old.js':"router.post('/gone', handle)",'test/old.test.js':"require('../src/stock')"};
  const defs=[{id:'stock',implementation:'src/stock.ts#stock',skills:['lookup']}];
  const bind=(agent)=>[{id:'stock',bindings:[{skill:'lookup',verification:{state:'matched'},agents:[agent]}]}];
  const scan=(files,prev=[],views=bind('new'))=>discoverDeliveryChanges(files,defs,views,prev);
  const original=scan(before,[],bind('old')).candidate;
  const copy=JSON.stringify(original);
  const after={'src/stock.ts':before['src/stock.ts'],'src/api.ts':"@Get('items') class A {}",
    'outside/new.js':"router.get('/new',handler); require('../src/stock')",
    'test/new.test.js':before['test/old.test.js']};
  const result=scan(after,original);
  assert.deepEqual(result.gaps,[]);
  assert.ok(result.added.some(r=>r.name==='GET /new'));
  assert.ok(result.added.some(r=>r.kind==='caller' && r.file==='outside/new.js'));
  assert.ok(result.added.some(r=>r.name==='GET items') && result.removed.some(r=>r.name==='GET stock'));
  assert.ok(result.removed.some(r=>r.name==='POST /gone'));
  assert.ok(result.removed.some(r=>r.kind==='test') && result.added.some(r=>r.kind==='test'));
  assert.ok(result.added.some(r=>r.kind==='binding'));
  assert.equal(JSON.stringify(original),copy);
  assert.deepEqual(scan(after,result.candidate).added,[]);
  assert.deepEqual(scan(before,original,bind('old')).removed,[]);
  assert.deepEqual(scan(after,original),result);
  const gaps=scan({...after,'x.js':"require(foo); router.get('/new', handler)"},original,[]).gaps;
  for(const key of ['unresolved','conflict','binding']) assert.ok(gaps.includes(key));
});
