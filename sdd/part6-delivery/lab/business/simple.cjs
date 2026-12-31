// Run against two prepared R26 directories. The reviewed test is run directly.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const groups=['ordinary','core','full'];
const base=path.resolve(process.argv[2]);
const results=[];
for(const topic of ['export','knowledge']){
  const cwd=path.join(base,topic);
  const [def]=JSON.parse(fs.readFileSync(path.join(cwd,'elpis.capabilities.json')));
  const installed=path.join(base,'export/node_modules/@fsiaonma/elpis');
  const cli=path.join(installed,'dist/cli.js');
  const commands={
    ordinary:['-e',`for(const name of ['src/entry.js','policy.md','src/basic.test.js']) console.log(name,require('fs').readFileSync(name,'utf8'))`],
    core:[cli,'capability','show',def.id],
    full:[cli,'delivery',def.id,'--plan']
  };
  for(let n=0;n<3;n++)for(let i=0;i<3;i++){
    const group=groups[(n+i)%3];
    const start=performance.now();
    const context=execFileSync(process.execPath,commands[group],{cwd,encoding:'utf8'});
    for(const key of ['src/entry.js','policy.md','src/basic.test.js'])assert.ok(context.includes(key));
    execFileSync(process.execPath,['src/basic.test.js'],{cwd});
    results.push({topic,group,n,seconds:+((performance.now()-start)/1000).toFixed(4),bytes:Buffer.byteLength(context)});
  }
}
console.log(JSON.stringify(results,null,2));
