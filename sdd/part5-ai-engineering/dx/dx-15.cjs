// 仅测量已确认声明的序列化与安全写入，不能用于初始化用户项目。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const cli = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/cli.js');
const reference = fs.readFileSync(path.resolve(__dirname, '../../../docs/guide/capability-reference.md'), 'utf8');
const block = reference.match(/```json\n([\s\S]*?)```/)[1];
const [approved] = JSON.parse(block);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-choice-'));
const file = path.join(dir, 'elpis.capabilities.json');

function generate(fields, confirmed) {
  if (!confirmed || !['id', 'purpose', 'contract', 'implementation'].every(k => fields[k]?.trim())) return false;
  fs.writeFileSync(file, JSON.stringify([fields], null, 2) + '\n', { flag: 'wx' });
  return true;
}
function check(action, exit) {
  const r = spawnSync(process.execPath, [cli, 'capability', action, ...(action === 'list' ? [] : ['stock.read'])],
    { cwd: dir, timeout: 5000, encoding: 'utf8' });
  assert.equal(r.status, exit, r.stderr + r.stdout);
  return JSON.parse(r.stdout);
}

try {
  assert.equal(generate(approved, false), false);
  assert.equal(generate({ ...approved, contract: '' }, true), false);
  assert.equal(fs.existsSync(file), false);
  const keep = path.join(dir, 'original');
  fs.writeFileSync(keep, 'untouched');
  for (const type of ['file', 'directory', 'link']) {
    if (type === 'link' && process.platform === 'win32') continue;
    if (type === 'file') fs.writeFileSync(file, 'existing');
    else if (type === 'directory') fs.mkdirSync(file);
    else fs.symlinkSync(keep, file);
    assert.throws(() => generate(approved, true), e => ['EEXIST', 'EISDIR', 'EACCES'].includes(e.code));
    if (type === 'file') assert.equal(fs.readFileSync(file, 'utf8'), 'existing');
    assert.equal(fs.readFileSync(keep, 'utf8'), 'untouched');
    fs.rmSync(file, { recursive: true });
  }
  fs.mkdirSync(path.join(dir, 'src'));
  const impl = path.join(dir, 'src/stock.js');
  for (const mode of ['copy', 'generate']) {
    if (mode === 'copy') fs.writeFileSync(file, block, { flag: 'wx' });
    else assert.equal(generate(approved, true), true);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), [approved]);
    assert.equal(check('list', 0).capabilities.length, 1);
    assert.equal(check('show', 0).view.contract, approved.contract);
    assert.equal(check('verify', 3).checks.implementation, 'missing');
    fs.copyFileSync(path.resolve(__dirname, '../../../examples/stock/src/stock.js'), impl);
    const { checks, acceptance } = check('verify', 3);
    assert.deepEqual(Object.values(checks), ['present', 'undeclared', 'undeclared', 'undeclared']);
    assert.equal(acceptance, 'not-run');
    assert.throws(() => generate(approved, true), { code: 'EEXIST' });
    console.log(mode, checks, acceptance);
    fs.unlinkSync(impl);
    fs.unlinkSync(file);
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
