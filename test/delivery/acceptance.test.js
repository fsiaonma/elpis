const assert = require('node:assert/strict');
const { assessDelivery } = require('@fsiaonma/elpis/nest');

describe('VD-05 mandatory verification', () => {
  const spec = {stock:{data:[{sku:'A1',available:7}],answer:'库存 7'},
    denied:{authorization:false,effects:{writes:0,notifications:0}},
    allowed:{authorization:true,effects:{writes:1,notifications:1}},
    recommend:{data:[{dept:'eng',id:1}],page:['upload','match','chat']}};
  const cases = Object.entries(spec).flatMap(([rule,items]) =>
    Object.entries(items).map(([kind,value]) => ({rule,kind,value})));
  const plan = {id:'hr',gaps:[],checks:cases.map(({rule,kind})=>({rule,kind}))};
  const approval = {id:'hr',revision:'v2',ruleVersion:'hr-v1',reviewId:'ref-1',reviewer:'independent',
    expectations:structuredClone(cases)};
  const records = structuredClone(cases).map(c => ({...c,id:'hr',revision:'v2',count:1,passed:true}));
  function verdict(rows=records, expected=cases) {
    return assessDelivery(plan,'v2',expected,rows,()=>approval).state;
  }
  it('requires the independently reviewed scope even when all supplied projections omit the same check',()=>{
    const cut={...plan,checks:plan.checks.slice(1)};
    assert.equal(assessDelivery(cut,'v2',cases.slice(1),records.slice(1),()=>approval).state,'incomplete');
    assert.equal(assessDelivery(plan,'v2',cases,records).state,'incomplete');
    for(const patch of [{revision:'v1'},{id:'other'},{reviewId:''},{reviewer:''},{ruleVersion:''}]){
      assert.equal(assessDelivery(plan,'v2',cases,records,()=>({...approval,...patch})).state,'incomplete');
    }
    assert.equal(assessDelivery(plan,'v2',records,records,()=>approval).state,'incomplete');
    assert.equal(assessDelivery({...plan,gaps:['binding']},'v2',cases,records,()=>approval).state,'incomplete');
  });
  it('rejects false answers, forbidden side effects, extra objects and fields', () => {
    for (const [rule,kind,value] of [
      ['stock','answer','库存 39'],['denied','effects',{writes:1,notifications:0}],
      ['denied','effects',{writes:0,notifications:1}],['recommend','data',[{dept:'sales',id:2}]],
      ['recommend','data',[{dept:'eng',id:1,phone:'private'}]]
    ]) {
      assert.equal(verdict(records.map(r=>r.rule===rule && r.kind===kind ? {...r,value}:r)),'failed');
      assert.equal(verdict(),'passed');
    }
  });
  it('never accepts unreviewed, missing, duplicated, stale or empty checks', () => {
    for (const rows of [[],records.slice(1),[...records,records[0]],
      ...[{count:0},{revision:'v1'},{id:'other'},{value:undefined}].map(p=>[{...records[0],...p},...records.slice(1)])]) {
      assert.equal(verdict(rows),'incomplete');
    }
    assert.equal(verdict(records,[]),'incomplete');
  });
});

it('VD-05 service passes while real Job detects a 39 answer for 7', function() {
  this.timeout(15000);
  const fs = require('node:fs');
  const path = require('node:path');
  const {execFileSync} = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vd-stock-'));
  try {
    const root = path.dirname(require.resolve('@fsiaonma/elpis'));
    fs.cpSync(path.join(root,'examples/stock'),tmp,{recursive:true});
    fs.mkdirSync(path.join(tmp,'node_modules/@fsiaonma'),{recursive:true});
    fs.symlinkSync(root,path.join(tmp,'node_modules/@fsiaonma/elpis'),'junction');
    const file = path.join(tmp,'agent.js');
    const source = fs.readFileSync(file,'utf8');
    assert.ok(source.includes("deploy('inventory-v1', () => '已完成'"));
    // Observe the installed Job in its server context before the application shuts down.
    const probe = `
      const { readDeliveryRun } = require('@fsiaonma/elpis');
      const evidence = await readDeliveryRun({
        app:'stock', channel:'job', subject:context.caller.subject, requestId:result.runId,
        expectedRevision:revision, ai:{id:'stock.read',implementation:stock.definition.implementation,skill:'read-stock'},
        authorizeTrace:id=>id===result.runId,traces:ctx.get(TraceService),authorize:(_,subject)=>subject===context.caller.subject,
        fetch:()=>({app:'stock',channel:'job',owner:context.caller.subject,requestId:result.runId,
          revision,entry:'check',ms:Date.now()-started,runId:result.runId,
          outcome:allowed?'ok':'forbidden',reads:reads()-previous,writes:0,notifications:0})
      });
      assert.equal(evidence.state,'observed');
      assert.equal(evidence.dispatch,allowed?'succeeded':'failed');
      if(allowed){
        const {assessDelivery}=require('@fsiaonma/elpis');
        const checks=[{rule:'stock',kind:'answer'}];
        const expected=[{...checks[0],value:'A1 库存 7'}];
        const verdict=assessDelivery({id:'stock.read',checks,gaps:[]},revision,expected,
          [{...checks[0],id:'stock.read',revision,count:1,passed:true,value:trace.output}],
          ()=>({id:'stock.read',revision,reviewId:'stock-1',ruleVersion:'r1',reviewer:'lab',expectations:expected}));
        assert.equal(verdict.state,revision==='inventory-v1'?'failed':'passed');
      }
      console.log('observed job',evidence.dispatch);
    `;
    const instrumented=source.replace('const result = await runtime.run','const started = Date.now(); const result = await runtime.run')
      .replace('const trace = await savedTrace(ctx, result);','const trace = await savedTrace(ctx, result);'+probe);
    fs.writeFileSync(file,instrumented.replace("deploy('inventory-v1', () => '已完成'",
      "deploy('inventory-v1', ({ok}) => ok ? 'A1 库存 39' : '已完成'"));
    const run = name => execFileSync(process.execPath,[name],{cwd:tmp,encoding:'utf8',timeout:10000});
    assert.match(run('check.js'),/stock.read OK/);
    const output=run('agent.js');
    assert.match(output,/observed job succeeded/);
    assert.match(output,/observed job failed/);
    assert.match(output,/stock.read repair verified/);
    assert.match(output,/answer-mismatch -> passed \(fixed\)/);
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
});
