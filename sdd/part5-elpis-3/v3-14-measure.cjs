// 只传入已验证的本地包目录。新进程和受控样例用于复验，不读取其他应用。
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const current = path.resolve(process.argv[2] || '.');
const previous = process.argv[3] && path.resolve(process.argv[3]);
const snapshot = 'elpis.impact.json';
const id = 'stock.read';
const commands = {
  quick: ['impact', id],
  strict: ['impact', id, '--strict'],
  check: ['snapshot', '--check'],
  generate: ['snapshot'],
};

function run(dir, name, status = 0, root = current) {
  const start = performance.now();
  const p = spawnSync(process.execPath, [path.join(root, 'dist/cli.js'), 'capability', ...commands[name]],
    { cwd: dir, encoding: 'utf8', timeout: 15000, env: {} });
  const ms = Math.round(performance.now() - start);
  assert.ifError(p.error);
  assert.equal(p.status, status, p.stdout + p.stderr);
  assert.equal(p.stderr, '');
  return { result: JSON.parse(p.stdout), ms };
}

function sample(dir, files) {
  const timings = { quick: [], strict: [], check: [] };
  for (let i = 0; i < 5; i++) {
    const order = Object.keys(timings);
    for (const name of i % 2 ? order.reverse() : order) {
      const { result, ms } = run(dir, name);
      assert.equal((result.impact ?? result).state, 'matched');
      if (name === 'strict') assert.equal(result.coverage.scan.files, files);
      if (name === 'quick') assert.equal(result.coverage.rescan, 'not-run');
      timings[name].push(ms);
    }
  }
  const medianMs = Object.fromEntries(Object.entries(timings).map(([k, v]) => [k, [...v].sort((a, b) => a - b)[2]]));
  return { files, timings, medianMs };
}

function measure(dir) {
  const write = (name, data) => fs.writeFileSync(path.join(dir, name), data);
  const note = { category: 'business_rule', title: '可用库存' };
  const definition = { id, purpose: '查库存', contract: 'sku → count', implementation: 'src/stock.ts#read',
    rules: 'rules.md', analysis: { sources: ['src'], knowledge: [note] } };
  // 仅当独立选定的原文正好等于公开标题时，才比较两种写法。
  const declaration = explicit => {
    const copy = structuredClone(definition);
    if (explicit) copy.analysis.knowledge[0].quote = note.title;
    return JSON.stringify([copy]);
  };
  function leaves(object, prefix = '') {
    if (typeof object !== 'object') return { [prefix]: object };
    return Object.assign({}, ...Object.entries(object).map(([key, value]) => leaves(value, prefix + '.' + key)));
  }
  const stages = [];
  let prior = [{}, {}];
  function saveDeclaration(step) {
    const rows = [false, true].map(explicit => leaves(JSON.parse(declaration(explicit))));
    const changed = rows.map((row, index) => Object.keys(row).filter(k => row[k] !== prior[index][k]).length);
    prior = rows;
    write('elpis.capabilities.json', declaration(false));
    stages.push({ step, titleOnlyFieldsChanged: changed[0], explicitFieldsChanged: changed[1] });
  }
  function review(imports, line) {
    const { result } = run(dir, 'generate');
    assert.deepEqual(result.items[0].imports.map(edge => edge.from), imports);
    assert.deepEqual(result.items[0].knowledge, [{ ...note, line }]);
    // 只在临时合成项目里按上面的独立预期保存候选。
    write(snapshot, JSON.stringify(result));
    const report = run(dir, 'strict').result;
    assert.equal(report.impact.state, 'matched');
    assert.equal(report.verification.acceptance, 'not-run');
  }
  function stale(recorded) {
    const before = fs.readFileSync(path.join(dir, snapshot));
    const report = run(dir, 'strict', 3).result;
    assert.equal(report.coverage.recorded, recorded);
    assert.deepEqual(report.impact, { state: 'stale' });
    assert.equal(run(dir, 'check', 3).result.state, 'stale');
    assert.deepEqual(fs.readFileSync(path.join(dir, snapshot)), before);
  }
  fs.mkdirSync(path.join(dir, 'src'));
  write('src/stock.ts', 'export function read() { return 7; }');
  write('src/api.ts', "import { read } from './stock';");
  write('rules.md', '# 可用库存\n仅允许查看北仓');
  const cost = { titleOnlyBytes: Buffer.byteLength(declaration(false)), explicitBytes: Buffer.byteLength(declaration(true)) };
  write('elpis.capabilities.json', declaration(true));
  const explicit = run(dir, 'generate').result;
  if (previous) assert.deepEqual(run(dir, 'generate', 0, previous).result, explicit);
  saveDeclaration('new');
  assert.deepEqual(run(dir, 'generate').result, explicit);
  const callers = ['src/api.ts'];
  review(callers, 1);
  const small = sample(dir, 2);
  write('src/job.ts', "export { read } from './stock';");
  saveDeclaration('static-import');
  assert.equal(run(dir, 'quick').result.impact.state, 'matched');
  stale('matched');
  callers.push('src/job.ts');
  review(callers, 1);
  write('src/lazy.ts', "export const lazy = () => import('./stock');");
  if (previous) {
    write('elpis.capabilities.json', declaration(true));
    assert.equal(run(dir, 'check', 0, previous).result.state, 'matched');
  }
  saveDeclaration('literal-import-expression');
  stale('matched');
  callers.push('src/lazy.ts');
  review(callers, 1);
  write('rules.md', '目录\n# 可用库存\n仅允许查看北仓');
  saveDeclaration('line-move');
  stale('stale');
  review(callers, 2);
  write('rules.md', '目录\n# 可用库存\n仅允许查看北仓公开商品');
  saveDeclaration('policy-body');
  stale('stale');
  review(callers, 2);
  write('rules.md', '目录\n# 公开库存\n仅允许查看北仓公开商品');
  assert.equal(run(dir, 'strict', 3).result.coverage.error, 'INVALID_CITATION');
  note.title = '公开库存';
  saveDeclaration('rename-anchor');
  stale('stale');
  review(callers, 2);
  for (let n = 0; n < 124; n++) write('src/other' + n + '.ts', 'export const value = ' + n + ';');
  const large = sample(dir, 128);
  write('src/runtime.ts', 'export const load = name => import(name);');
  const gap = run(dir, 'strict', 3).result;
  assert.equal(gap.impact.state, 'unavailable');
  assert.equal(gap.coverage.scan.dynamic, 1);
  assert.equal(run(dir, 'check').result.state, 'matched');
  return { node: process.version, platform: process.platform, arch: process.arch,
    comparedPrevious: Boolean(previous), cost, stages, small, large };
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-impact-cost-'));
try {
  console.log(JSON.stringify(measure(dir), null, 2));
} finally {
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
