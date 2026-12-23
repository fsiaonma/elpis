import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vector from '../fixtures/vector.json' with { type: 'json' };
import display from '../fixtures/public.json' with { type: 'json' };

const root = process.env.HARNESS_LAB;
assert(root && existsSync(join(root, 'versions.json')));
const dir = name => join(root, `elpis-${name}`);
const load = name => createRequire(join(dir(name), 'package.json'));
const ip = '127.0.0.1';
const state = mkdtempSync(join(root, 'tmp/p-'));
const out = console.log;
try {
  for (const name of ['repomap', 'context']) {
    process.chdir(dir(name));
    const req = load(name);
    assert.equal(typeof req('./dist/repo/snapshot').createSnapshot, 'function');
    assert.equal(typeof req('./dist/analyzers/static').runStaticAnalysis, 'function');
    if (name === 'context') {
      assert.equal(typeof req('./dist/analyzers/conventions').extractConventionHints, 'function');
      assert.equal(typeof req('./dist/knowledge/validate-knowledge').validateKnowledgeBatch, 'function');
      assert.equal(typeof req('./dist/context/report').createContextReport, 'function');
    } else assert.equal(typeof req('./dist/evidence/report').createReport, 'function');
    out(name, 'snapshot + analysis + report exports OK');
  }
  assert.equal(vector.values.filter(x => x > 200).length, display.after.summary.exceededCount);
  assert.equal(vector.files[display.source.document].trim(), display.source.rule);
  assert.equal(vector.files[display.source.from].split('\n')[0], display.source.import);
  process.chdir(dir('sandbox'));
  const tap = execFileSync(process.execPath, ['--test', 'test/harness3.js'], { encoding: 'utf8', timeout: 30000 });
  assert.match(tap, /^# pass 2$/m);
  out('Sandbox: controlled harness3 2/2 OK');
  process.chdir(dir('observe'));
  Object.assign(process.env, { OBSERVE_ALLOWED_LOCAL_ROOTS: state, ELPIS_RAG_DATA_DIR: state,
    DATABASE_PATH: join(state, 'observe.db'), DASHBOARD_DIR: state });
  const { createApp } = await import(join(process.cwd(), 'server/dist/src/bootstrap.js'));
  const obs = await createApp(undefined, { logger: false });
  try {
    await obs.listen(0, ip);
    const { address, port } = obs.getHttpServer().address();
    assert.equal(address, ip);
    const health = await fetch(`http://${ip}:${port}/api/health`, { redirect: 'error' });
    assert.equal((await health.json()).data.status, 'ok');
    assert(existsSync(process.env.DATABASE_PATH));
    out('Observe: HTTP + private SQLite OK');
  } finally { await obs.close(); }
  process.chdir(dir('eval'));
  process.env.EVAL_DATA_DIR = join(state, 'eval');
  process.env.EVAL_ALLOWED_LOCAL_ROOTS = state;
  const { signHeaders } = load('sandbox')('./console/protocol');
  const write = process.stdout.write;
  let app;
  try {
    process.stdout.write = () => true;
    app = await load('eval')('@fsiaonma/elpis').serverStart({ name: 'Elpis Eval' });
  } finally { process.stdout.write = write; }
  try {
    createRequire(load('eval').resolve('@fsiaonma/elpis'))('log4js').configure({
      appenders: { console: { type: 'console' } },
      categories: { default: { appenders: ['console'], level: 'off' } },
    });
    const { address, port } = app.getHttpServer().address();
    assert.equal(address, ip);
    const url = `http://${ip}:${port}/api/proj/agent-eval/projects`;
    const result = await fetch(url, { headers: { ...signHeaders(), proj_key: 'workspace' }, redirect: 'error' });
    const body = await result.json();
    assert.equal(body.success, true, `Eval ${result.status}: ${body.code}`);
    assert.deepEqual(body.data, []);
    out('Eval: signed HTTP /projects empty OK');
  } finally { await app.close(); }
} finally {
  console.log = out;
  rmSync(state, { recursive: true, force: true });
}
