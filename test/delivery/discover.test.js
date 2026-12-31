const assert = require('node:assert/strict');
const { discoverDeliveryChanges } = require('@fsiaonma/elpis/nest');
it('VD-19 finds six changes without rewriting reviewed sources', () => {
  const before = {'src/stock.ts':'export const stock = 7', 'src/api.ts':"@Controller('') class A { @Get('stock') list(){} }",
    'src/old.js':"router.post('/gone', handle)",'test/old.test.js':"require('../src/stock')"};
  const defs=[{id:'stock',implementation:'src/stock.ts#stock',skills:['lookup']}];
  const bind=(agent)=>[{id:'stock',bindings:[{skill:'lookup',registration:'registered',verification:{state:'matched'},agents:[agent]}]}];
  const scan=(files,prev=[],views=bind('new'))=>discoverDeliveryChanges(files,defs,views,prev);
  const original=scan(before,[],bind('old')).candidate;
  const copy=JSON.stringify(original);
  const after={'src/stock.ts':before['src/stock.ts'],'src/api.ts':"@Controller('') class A { @Get('items') list(){} }",
    'outside/new.js':"router.get('/new',handler); require('../src/stock')",
    'test/new.test.js':before['test/old.test.js']};
  const result=scan(after,original);
  assert.deepEqual(result.gaps,[]);
  assert.ok(result.added.some(r=>r.name==='GET /new'));
  assert.ok(result.added.some(r=>r.kind==='caller' && r.file==='outside/new.js'));
  assert.ok(result.added.some(r=>r.name==='GET /items') && result.removed.some(r=>r.name==='GET /stock'));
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

it('VD-19 resolves Nest controller prefixes, empty paths and ignores line shifts',()=>{
  const code=prefix=>`import {read} from './stock'; @Controller('${prefix}') class A {
    @Get() one(){return read()} @Get('items') list(){return read()}
  } @Controller('other') class B { @Get('items') list(){} }`;
  const defs=[{id:'stock',implementation:'src/stock.ts#read',entries:['GET /api/project-summary']}];
  const scan=(text,baseline)=>discoverDeliveryChanges({'src/stock.ts':'export function read(){}',
    'src/a.ts':text},defs,[],baseline);
  const original=code('api/project-summary');
  const {candidate}=scan(original);
  assert.ok(candidate.some(e=>e.name==='GET /api/project-summary'&&e.capability==='stock'));
  assert.ok(candidate.some(e=>e.name==='GET /other/items'));
  const moved=scan('\n'+original,candidate);
  assert.deepEqual([moved.added,moved.removed],[[],[]]);
  const changed=scan(code('api/stock'),candidate);
  assert.deepEqual(changed.added.map(r=>r.name),['GET /api/stock','GET /api/stock/items']);
  assert.equal(changed.removed.length,2);
  assert.ok(scan(original.replace("'api/project-summary'",'path')).gaps.includes('unresolved'));
});
