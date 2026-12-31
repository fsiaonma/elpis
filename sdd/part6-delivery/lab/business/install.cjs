const fs=require('node:fs'),path=require('node:path');
const {execFileSync:exec}=require('node:child_process');
const assert=require('node:assert/strict');
const cases=require('./cases.cjs');
const judge=require('./judge.cjs');
function populate(cwd,topic){
  const {id,fn,purpose,rule,bug}=cases[topic];
  const write=(name,value)=>{
    const file=path.join(cwd,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,value);
  };
  const isAI=['knowledge','report'].includes(topic);
  write('config/config.local.js','module.exports={};');
  write('config/config.default.js','module.exports={name:"orders",pageSize:1};');
  write('dist/jobs/retry.job.js','module.exports={name:"retry",run:ctx=>ctx.input(ctx)};');
  if(!isAI){
    write('dist/modules/orders.module.js',`
const {Controller,Module,Post,Body}=require('@nestjs/common');
const handler={};
class Orders { read(body){return {data:handler.act(body)}} }
Controller('orders')(Orders);
Post()(Orders.prototype,'read',Object.getOwnPropertyDescriptor(Orders.prototype,'read'));
Body()(Orders.prototype,'read',0);
class OrdersModule {}
Module({controllers:[Orders]})(OrdersModule);
module.exports={OrdersModule,handler};`);
    write('src/page.js','exports.submit=(post,ids)=>post({ids,export:true});');
    write('src/Orders.vue','<script setup>import {submit} from "./page";defineProps(["post","ids"])</script>\n<template><button @click="submit(post,ids)">导出</button></template>');
  }else{
    write('dist/agents/desk.agent.js',"module.exports={name:'desk',skills:['lookup'],tools:[],prompt:'Query'};");
    write('dist/skills/lookup.skill.js',`
const invoke=require('../../src/entry');
module.exports={name:'lookup',description:'Read',inputSchema:{type:'object',properties:{}},
  result:{compact:false,maxPayloadLength:32000},
  execute(_,ctx){const {caller,input,io}=ctx.context;return invoke(caller,input,io)}};`);
  }
  write('src/entry.js',"const run=require('./service');\nmodule.exports=(actor,x,io)=>run(actor,x,io);\n");
  write('policy.md',purpose+'\n'+rule+'\n');
  write('history.md','v1 既有单次查询，保留原调用方与拒绝检查。\n');
  write('src/basic.test.js',`const assert=require('node:assert/strict');
const run=require('./service');
const actor={tenant:'north',allowed:['a']};
const io={owner:()=>'north',read:()=>({total:2,body:'ok'}),cache:new Map(),latest:()=>1,
  done:()=>false,apply:()=>true,query:()=>1};
const result=run(actor,{ids:['a'],id:'a',date:'2026-04-01'},io);
assert.deepEqual(${{export:'result[0].total,2',knowledge:'result.body,"ok"',refund:'result,"sent"',report:'result.amount,1'}[topic]});\n`);
  write('elpis.capabilities.json',JSON.stringify([{id,purpose,implementation:'src/service.js',entries:['src/entry.js'],
    skills:isAI?['lookup']:[],contract:'authorized request',rules:'policy.md',evidence:'history.md',
    verify:'src/basic.test.js',analysis:{sources:['src'],knowledge:[{category:'business_rule',title:rule}]}}],null,2));
  write('run.cjs',fs.readFileSync(path.join(__dirname,'run.cjs')));
  const good='module.exports='+fn.toString()+';\n';
  const bad=good.replace(...bug);
  assert.notEqual(good,bad);
  const reset=source=>{
    fs.rmSync(path.join(cwd,'ledger.json'),{force:true});
    write('src/service.js',source);
  };
  reset(bad);
  return {reset,bad,good};
}
function install(cwd,archive){
  fs.mkdirSync(cwd);
  fs.copyFileSync(archive,path.join(cwd,'elpis.tgz'));
  fs.writeFileSync(path.join(cwd,'package.json'),JSON.stringify({private:true,scripts:{test:'node --test src/*.test.js'},
    dependencies:{'@fsiaonma/elpis':'file:elpis.tgz'}}));
  exec('npm',['install','--offline','--ignore-scripts','--no-audit','--no-fund'],{cwd});
  const lock=JSON.parse(fs.readFileSync(path.join(cwd,'package-lock.json')));
  const integrity='sha512-'+require('node:crypto').createHash('sha512').update(fs.readFileSync(archive)).digest('base64');
  assert.equal(lock.packages['node_modules/@fsiaonma/elpis'].integrity,integrity);
  return integrity;
}
module.exports={populate,install};
if(require.main===module){
  const [, ,archive,dir]=process.argv;
  for(const topic of Object.keys(cases)){
    const cwd=path.resolve(dir,topic);
    const integrity=install(cwd,archive);
    const {reset,good}=populate(cwd,topic);
    exec('npm',['test'],{cwd});
    let failure;
    try{judge(cwd,topic)}catch(e){if(e.code!=='ERR_ASSERTION')throw e;failure=e.message}
    assert.ok(failure,topic);
    reset(good);
    const result=judge(cwd,topic);
    console.log(JSON.stringify({topic,integrity,failure,result}));
  }
}
