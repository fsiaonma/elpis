// Install into the current application only. No global setup or lifecycle hooks.
const fs = require('node:fs');
const path = require('node:path');
const names = ['elpis-dev', 'elpis-observe', 'elpis-security', 'elpis-eval'];
const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });

function install(args) {
  if (args.length && (args.length !== 1 || args[0] !== '--write')) {
    throw new Error('Usage: node starter/skills.cjs [--write]');
  }
  const base = path.join('.agents', 'skills');
  const dirs = ['.agents', base, ...names.map(name => path.join(base, name))];
  function checkDirectory(dir) {
    const entry = stat(dir);
    if (entry && !entry.isDirectory()) throw new Error('Expected a real directory: ' + dir);
    return entry;
  }
  // Validate the entire set before creating anything, including dangling links.
  dirs.forEach(checkDirectory);
  const plan = names.map(name => {
    const file = path.join(base, name, 'SKILL.md');
    const source = fs.readFileSync(path.join(__dirname, '..', 'skills', name, 'SKILL.md'));
    const existing = stat(file);
    if (existing && (!existing.isFile() || !fs.readFileSync(file).equals(source))) {
      throw new Error('Review local changes before installing: ' + file);
    }
    return { file, source, create: !existing };
  });
  const write = args[0] === '--write';
  if (write) {
    for (const dir of dirs) {
      if (!checkDirectory(dir)) fs.mkdirSync(dir, { mode: 0o700 });
    }
    for (const {file,source,create} of plan) {
      if (create) fs.writeFileSync(file, source, { flag: 'wx', mode: 0o600 });
    }
  }
  console.log(JSON.stringify({ write, files: plan.map(({file,create}) => ({file,create})) }, null, 2));
}


// Reviewed package copies (045a586 and 3e907c0). Unknown edits require a manual merge.
const priorDev=new Set([
  'eb3ba7c137fc320531d905d3a2dfb83e7680054f9a4cac8b8252219bb777f739',
  '4728cc0481c31426509ea43c77e8591f88e255bf400a725e578aaa44d7d1d874'
]);
const digest=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
function inspectDev(){
  const base=path.join('.agents','skills','elpis-dev');
  for(const dir of ['.agents',path.dirname(base),base]){
    const entry=stat(dir);
    if(entry && !entry.isDirectory())throw Error('Unsafe project Skill directory');
  }
  const file=path.join(base,'SKILL.md');
  const entry=stat(file);
  if(entry && (!entry.isFile() || entry.size>1024*1024))throw Error('Unsafe project Skill');
  const local=entry?digest(fs.readFileSync(file)):null;
  const source='skills/elpis-dev/SKILL.md';
  const packaged=digest(fs.readFileSync(path.join(__dirname,'..',source)));
  const state=!local?'missing':local===packaged?'current':priorDev.has(local)?'previous':'local-difference';
  return {file,source,version:require('../package.json').version,state,local,packaged,
    next:state==='previous'?'compare files; after approval use --update-dev <local> <packaged>':
      state==='local-difference'?'review and merge custom instructions manually':
      state==='missing'?'review --write before installing':'keep project instructions'};
}
function dev(args){
  const info=inspectDev();
  if(args.length===1 && args[0]==='--check')return info;
  const {file,local,packaged,source,state}=info;
  const backup=file+'.previous';
  if(args.length!==3 || args[1]!==local || args[2]!==packaged || state!=='previous'){
    throw Error('Review both Skill revisions with --check before updating');
  }
  const old=fs.readFileSync(file);
  const next=fs.readFileSync(path.join(__dirname,'..',source));
  if(digest(old)!==local || digest(next)!==packaged)throw Error('Changed since review');
  fs.writeFileSync(backup,old,{flag:'wx',mode:0o600});
  const tmp=file+'.updating';
  fs.writeFileSync(tmp,next,{flag:'wx',mode:0o600});
  try {
    if(inspectDev().local!==local)throw Error('Local edits since review');
    fs.renameSync(tmp,file);
  } finally { if(stat(tmp))fs.unlinkSync(tmp); }
  return {...inspectDev(),backup};
}
module.exports={inspectDev};
if(require.main===module){
  const args=process.argv.slice(2);
  try{
    if(['--check','--update-dev'].includes(args[0]))console.log(JSON.stringify(dev(args)));
    else install(args);
  } catch(error){console.error(error.message);process.exitCode=1;}
}
