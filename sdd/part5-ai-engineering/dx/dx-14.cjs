// 离线对照。只在临时练习目录中使用本人已核验的正式安装。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const app = fs.realpathSync(process.argv[2]);
require('../../../scripts/quick-start/guide').checkPackage(app);
const source = path.join(app, 'node_modules/@fsiaonma/elpis/examples/stock');
const root = fs.mkdtempSync(path.join(app, 'compare-'));
const results = { manual: [], temporary: [] };

function run(mode, missing) {
  const start = performance.now();
  const cwd = mode === 'manual' ? path.join(root, 'stock') : fs.mkdtempSync(path.join(root, 'stock-'));
  try {
    fs.cpSync(source, cwd, { recursive: true, force: false, errorOnExist: true });
    if (missing) fs.renameSync(path.join(cwd, 'src/stock.skill.js'), path.join(cwd, 'disabled'));
    for (const name of ['check.js', 'agent.js']) {
      const result = spawnSync(process.execPath, [name], { cwd, encoding: 'utf8', timeout: 15000 });
      assert.ifError(result.error);
      if (missing && name === 'agent.js') {
        assert.equal(result.status, 1);
        assert.match(result.stderr, /MODULE_NOT_FOUND/);
        return;
      }
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, name === 'agent.js' ? /answer-mismatch -> passed \(fixed\)/ : /stock.read OK/);
    }
  } finally {
    if (mode === 'temporary') fs.rmSync(cwd, { recursive: true, force: true });
    const elapsed = Math.round(performance.now() - start);
    assert.equal(fs.existsSync(cwd), mode === 'manual');
    if (mode === 'manual') fs.rmSync(cwd, { recursive: true });
    if (!missing) results[mode].push(elapsed);
  }
}

try {
  for (const mode of ['manual', 'temporary']) run(mode, true);
  for (let i = 0; i < 3; i++) {
    const first = i % 2 ? 'temporary' : 'manual';
    const last = i % 2 ? 'manual' : 'temporary';
    run(first, false);
    run(last, false);
  }
  fs.mkdirSync(path.join(root, 'stock'));
  fs.writeFileSync(path.join(root, 'stock/check.js'), 'keep');
  run('temporary', true);
  assert.equal(fs.readFileSync(path.join(root, 'stock/check.js'), 'utf8'), 'keep');
  console.log(results);
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
