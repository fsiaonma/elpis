// Explicit, offline project setup. No application code, credentials or business assumptions.
const fs = require('node:fs');
const path = require('node:path');
const pkg = require('../package.json');

function blank(mode) {
  const guide = mode === 'web'
    ? 'Web 项目。按需求创建页面和服务端接口。无需 AI 时显式设置 aiRuntime: false。'
    : 'Agent 项目。按需求定义工具和授权边界。工具执行、返回数据和最终回答分别验证。';
  return new Map([
    ['AGENTS.md', `# 开发约定

${guide}
先读本目录的 package.json、锁文件和 sdd/README.md，保留已有修改。
安装后查看 node_modules/@fsiaonma/elpis/DEVELOPMENT.md。从用户的需求开始，不复制示例应用。
业务规则、身份和验收条件没有定下来时先询问。先写失败用例，再实现和验证。
有真实实现后再登记 elpis.capabilities.json。已有声明时用本地 elpis capability list 查看，
用 elpis capability impact <id> --strict 核对覆盖范围。缺少声明或证据时说明缺口。
`],
    ['sdd/README.md', '# 需求记录\n\n按实际需求建立子目录，用 spec.md 记录规则和验收条件，plan.md 记录方案，tasks.md 记录任务与实测结果。\n']
  ]);
}

function start([mode, name, flag, ...rest], createFiles = blank) {
  if (!['web','agent'].includes(mode) || !name || !/^[a-z][a-z0-9-]{0,63}$/.test(name)
    || (flag !== undefined && flag !== '--write') || rest.length) {
    throw new Error('Usage: node starter/start.cjs <web|agent> <new-directory> [--write]');
  }
  const meta = { name, private: true, engines: pkg.engines, dependencies: { [pkg.name]: pkg.version } };
  const files = createFiles(mode, meta);
  files.set('package.json', JSON.stringify(meta, null, 2) + '\n');
  files.set('.gitignore', 'node_modules/\ndist/\n.elpis/\n.env*\n*.log\n');
  if (fs.lstatSync(name, {throwIfNoEntry:false})) throw new Error('Target already exists: ' + name);
  console.log(JSON.stringify({mode, name, files:[...files.keys()], write: !!flag}));
  if (!flag) return;
  // Exclusive creation also rejects a dangling symlink or a concurrently created target.
  fs.mkdirSync(name, {mode:0o700});
  for (const [file, body] of files) {
    const target = path.join(name, file);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.writeFileSync(target, body, {flag:'wx'});
  }
}
module.exports = { start };
if (require.main === module) {
  try { start(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
