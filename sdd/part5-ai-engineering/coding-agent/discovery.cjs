// Local Codex metadata only. No thread, model invocation or global skill installation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn,execFileSync} = require('node:child_process');
const {createInterface} = require('node:readline');
const root = fs.realpathSync(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'elpis-discovery-')));
const cwd = path.join(root, 'project');
const dir = path.join(cwd, '.agents/skills/elpis-dev');
const source = path.resolve(__dirname, '../../../skills/elpis-dev/SKILL.md');
const file = path.join(dir, 'SKILL.md');

const env = {PATH:process.env.PATH, HOME:root, CODEX_HOME:path.join(root,'codex'), TMPDIR:root};
const binary = process.env.CODEX_BIN || 'codex';
const prompt = fs.readFileSync(path.join(__dirname,'spec.md'),'utf8').split('| A · 新建传统应用 | ')[1].split(' |')[0];
function visible(directory, request) {
  const input = execFileSync(binary,['debug','prompt-input',request],{cwd:directory, env,encoding:'utf8',timeout:15000,stdio:'pipe'});
  assert.ok(input.includes(request));
  // Keep only booleans about our own artifacts. Never persist the rendered prompt.
  return {skill:input.includes('elpis-dev'), rule:input.includes('hello.read'), full:input.includes('DEVELOPMENT.md'),
    handoff:['sdd/README.md','spec.md','plan.md','tasks.md'].every(term=>input.includes(term))};
}
async function discover() {
  const child = spawn(binary, ['app-server'], {
    cwd, env,
    stdio: ['pipe','pipe','inherit']
  });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  const timer = setTimeout(() => child.kill('SIGKILL'), 15000);
  const send = msg => child.stdin.write(JSON.stringify({jsonrpc:'2.0', ...msg})+'\n');
  child.stdin.on('error', () => {});
  try {
    send({id:1,method:'initialize',params:{clientInfo:{name:'elpis_check',version:'1'}}});
    for await (const line of createInterface({input: child.stdout})) {
      const message = JSON.parse(line);
      if (message.error) throw new Error(message.error.message);
      if (message.id === 1) {
        send({method:'initialized'});
        send({id:2,method:'skills/list',params:{cwds:[cwd],forceReload:true}});
      }
      if (message.id === 2) {
        const [listing] = message.result.data;
        assert.deepEqual(listing.errors, []);
        return listing.skills.find(s => s.name === 'elpis-dev');
      }
    }
    throw new Error('No skills/list response');
  } finally {
    child.stdin.end();
    child.kill();
    await done;
    clearTimeout(timer);
  }
}
async function run() {
  fs.mkdirSync(cwd);
  fs.mkdirSync(path.join(root,'codex'));
  assert.deepEqual(visible(cwd,prompt),{skill:false, rule:false, full:false, handoff:false});
  assert.equal(await discover(), undefined);
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(file, fs.readFileSync(source,'utf8').replace(/^description: .*$/m,'description: Elpis legacy'));
  assert.equal((await discover())?.description, 'Elpis legacy');
  fs.copyFileSync(source, file);
  const skill = await discover();
  assert.ok(skill.enabled && skill.description.includes('@fsiaonma/elpis'));
  assert.equal(skill.path, file);
  const installed = visible(cwd,prompt);
  assert.ok(installed.skill);
  const explicit = visible(cwd,'$elpis-dev '+prompt);
  execFileSync(process.execPath,[path.resolve(__dirname,'../../../examples/starter/start.cjs'),'web','handoff','--write'],{cwd:root,env});
  const app = path.join(root,'handoff');
  const handoff = visible(app,'检查当前应用的业务和验证方式');
  assert.ok(handoff.rule && handoff.handoff);
  fs.renameSync(path.join(app,'AGENTS.md'), path.join(app,'disabled.md'));
  const removed = visible(app,'检查当前应用的业务和验证方式');
  assert.ok(!removed.rule && !removed.handoff);
  console.log({installed,explicit, handoff:'AGENTS.md read; absent after removal'});
  fs.unlinkSync(file);
  assert.equal(await discover(), undefined);
  console.log('skills/list: absent → installed → upgraded → absent');
}
run().finally(() => fs.rmSync(root,{recursive:true,force:true})).catch(error => { console.error(error); process.exitCode=1; });
