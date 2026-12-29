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

try { install(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
