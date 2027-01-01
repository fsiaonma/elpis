const fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const cli=(...args)=>execFileSync(process.execPath,['node_modules/.bin/elpis','capability',...args],{encoding:'utf8'});
const proposed=cli('snapshot');
const {items}=JSON.parse(proposed);
assert.equal(items.length,1);
assert.equal(items[0].id,'stock.read');
const imports=items[0].imports.map(i=>i.from).sort();
console.log('stock.read',imports);
assert.deepEqual(imports,['src/agent.js','src/stock.skill.js','src/web.js']);
if(process.argv[2]!=='--reviewed'){
  console.log('Review src, check.js and the page tests. Confirm with npm run snapshot -- --reviewed.');
}else{
  const file='elpis.impact.json';
  const old=fs.existsSync(file)?fs.readFileSync(file):null;
  try{
    fs.writeFileSync(file,proposed);
    const report=JSON.parse(cli('impact','stock.read','--strict'));
    assert.equal(report.impact.state,'matched');
    assert.deepEqual(report.coverage.scan.review,[]);
    assert.equal(JSON.parse(cli('snapshot','--check')).state,'matched');
    console.log('strict impact matched');
  }catch(error){
    if(old)fs.writeFileSync(file,old);else fs.unlinkSync(file);
    throw error;
  }
}
