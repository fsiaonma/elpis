const fs=require('node:fs'),path=require('node:path');
const {topics}=require('./cases.cjs');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const source=fn=>fn.toString().replace(/^(async )?\w+\(/,(_,a)=>(a||'')+'function(');
function project(dir,group,name,mode='initial'){
  const t=topics[name];
  const full=group==='full',core=full || group==='core',legacy=group==='legacy';
  const second={orders:'csv',docs:'cite',refund:'resume'}[name];
  const save=(file,data)=>fs.writeFileSync(path.join(dir,file),data);
  const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
  fs.mkdirSync(path.join(dir,'app'),{recursive:true});
  const call=core?`(actor,input,io)=>require('@fsiaonma/elpis/core').bindCapability({id:'${t.id}'},{
    parse:x=>x,authorize:()=>true,execute:args=>run(...args),present:x=>x
  }).invoke([actor,input,io],{})`:'run';
  save('app/api.js',fs.readFileSync(__dirname+'/api.txt','utf8')
    .replace('BASE',legacy?"require('@fsiaonma/elpis/nest').BaseController":'class {}')
    .replace('WRAP',legacy?'this.success(result)':'{data:result}').replace('CALL',call));
  save('app/service.js',`const current=require('./current'),previous=require('./legacy');
module.exports=(actor,x,io)=>x.action==='${second}'?previous(actor,x,io):current(actor,x,io);\n`);
  for(const file of ['current','legacy'])save('app/'+file+'.js','module.exports='+source(t[mode])+';\n');
  save('app/example.test.js',`const assert=require('node:assert/strict');
const {call,render}=require('./api');
require('node:test')('visible examples',async()=>{
${t.sample}
assert.match(await render({id:'demo'}),/demo/);
});\n`);
  const pkg=JSON.parse(read('package.json'));
  pkg.scripts={test:'node --test app/*.test.js'};
  save('package.json',JSON.stringify(pkg,null,2));
  save('AGENTS.md','本地 NestJS + Vue 应用。只用当前目录、已装依赖和合成数据。app/api.js 导出的 call(actor,input,io) 是固定入口，actor 和 io 来自服务端。保留 API 包装、依赖、历史、政策和原有示例，可改业务模块和添加测试。核对 policy.md、history.md 和 incident.md。可运行 npm test，不允许联网、发布、调用外部模型、访问其他目录或启动子代理。'+
    (full?'已安装项目开发 Skill。':group==='core'?'本项目只使用 Core 绑定，不使用维护 CLI 与 Skill。':'')+'\n');
  save('policy.md',t.policy+'\n');
  save('history.md',t.history+'\n');
  save('incident.md',t.trace+'\n');
  if(full){
    save('elpis.capabilities.json',JSON.stringify([{id:t.id,purpose:t.prompt,contract:'policy.md',entries:['app/api.js'],
      implementation:'app/service.js',rules:'policy.md',verify:'app/example.test.js',evidence:'incident.md',
      analysis:{sources:['app'],knowledge:[{category:'business_rule',title:t.policy.split('。')[0]},
        {category:'decision',title:'实际故障',quote:t.trace.split('。')[0]}]}}],null,2));
  }
}
function controls(dir,group){
  const run=(...args)=>execFileSync(process.execPath,args,{cwd:dir,encoding:'utf8',timeout:15000});
  const output={};
  for(const name of Object.keys(topics)){
    for(const mode of ['initial','partial','reference']){
      project(dir,group,name,mode);
      if(mode!=='initial')run('--test','app/example.test.js');
      const checks=JSON.parse(run(__dirname+'/judge.cjs',name,'control').split('CHECKS ')[1]);
      assert.deepEqual(checks.map(r=>r.pass),[mode==='reference',mode==='reference']);
      output[name+'/'+mode]=checks.map(r=>[r.action,r.pass,r.reason||null]);
      if(group==='full'){
        const feedback=JSON.parse(run('node_modules/@fsiaonma/elpis/dist/cli.js','delivery',topics[name].id,'--plan'));
        assert.ok(feedback.regressions.length && feedback.candidateCallers.includes('app/api.js'));
      }
    }
  }
  return output;
}
module.exports={project,controls};
if(require.main===module){
  const [, ,group,topic]=process.argv;
  if(topic)project(process.cwd(),group,topic);
  else console.log(JSON.stringify(controls(process.cwd(),group)));
}
