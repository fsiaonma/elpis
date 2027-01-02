// Materialize the reference app in a NEW subdirectory. Never modify an existing app.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const name = process.argv[2];
if (!['staff','resume'].includes(name)) throw Error('Expected staff or resume');
const ai = name === 'resume';
const id = ai ? 'resume.read' : 'staff.list';
const src = path.join(__dirname, name);
const read = file => fs.readFileSync(path.join(src,file),'utf8');
const write = (file,body) => {
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file,body);
};
const json = data => JSON.stringify(data,null,2)+'\n';
execFileSync(process.execPath,[path.resolve(__dirname,'../../../../examples/starter/start.cjs'),'web',name,'--write']);
process.chdir(name);
for (const f of ['greet.ts','hello.controller.ts','hello.module.ts']) fs.unlinkSync('app/modules/hello/'+f);
const base = 'app/modules/'+name;
for (const file of ['service.ts','api.module.ts']) write(base+'/'+file,read(file));
write('app/pages/project-list/project-list.vue',read('page.vue')+'\n'+fs.readFileSync(path.join(__dirname,'theme.css'),'utf8'));
write('check.js',read('check.cjs'));
write('README.md', read('rules.md'));
const meta = JSON.parse(fs.readFileSync('package.json'));
delete meta.scripts['verify:hello.read'];
meta.scripts['verify:'+id] = 'npm run build:modules && node check.js';
meta.scripts.test = 'npm run verify:'+id;
write('package.json',json(meta));
write('AGENTS.md', fs.readFileSync('AGENTS.md','utf8').replaceAll('hello.read',id)
  .split('改名字后')[0]+'按 README.md 复验本机示例。无权时不得写入或访问受限资料。\n');
write('elpis.capabilities.json',json([{
  id, purpose:ai?'按权限读取简历匹配结果':'查看员工及部门',contract:ai?'id → { id, name, role, skills }':'() → { people, teams }',
  implementation:base+'/service.ts#lookup', entries:[base+'/api.module.ts'], skills:ai?['read-resume']:[],
  rules:'README.md',evidence:'README.md#验收', verify:'check.js',analysis:{sources:['app/modules',...(ai?['app/skills']:[])]}
}]));
write('server.js', `process.env.IP = '127.0.0.1';
const {serverStart} = require('@fsiaonma/elpis');
serverStart({name:'${name}',homePage:'/view/project-list',aiRuntime:${ai}}).then(app => {
  process.send?.({port:app.getHttpServer().address().port});
});
`);
if (ai) {
  write('app/agents/reader.agent.ts',read('reader.agent.ts'));
  write('app/skills/read.skill.ts',read('read.skill.ts'));
  write('config/config.default.js',read('config.cjs'));
}
