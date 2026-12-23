import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { labRoot } from './helpers.mjs';

const example = join(dirname(fileURLToPath(import.meta.url)), '..');

test('doctor succeeds in isolated lab and reports module readiness', async () => {
  labRoot();
  const { doctor } = await import('../lib/api.mjs');
  const result = await doctor();
  assert.equal(result.ok, true);
  assert.equal(result.node, true);
  assert.equal(result.git, true);
  assert.equal(result.lab, true);
  assert.equal(result.modules.repomap, true);
  assert.equal(result.modules.context, true);
  assert.equal(result.modules.sandbox, true);
  assert.equal(result.modules.observe, true);
  assert.equal(result.modules.eval, true);
  assert.equal(result.probedServices, false);
  assert.equal(result.heads.repomap, true);
  assert.deepEqual(result.missing, []);
});

test('clean CLI rejects out-of-bounds session ids', () => {
  labRoot();
  const run = spawnSync(process.execPath, ['cli.mjs', 'clean', '../escape'], {
    cwd: example,
    env: process.env,
    encoding: 'utf8',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stdout + run.stderr, /invalid session/);
  assert.doesNotMatch(run.stdout + run.stderr, /AssertionError|ENOENT|EPERM/);
});

test('doctor CLI exits 0 in lab', () => {
  labRoot();
  const run = spawnSync(process.execPath, ['cli.mjs', 'doctor'], {
    cwd: example,
    env: process.env,
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  assert.match(run.stdout, /doctor/i);
  assert.doesNotMatch(run.stdout + run.stderr, /SANDBOX_SERVICE_TOKEN|x-sandbox-scope/i);
});

test('doctor CLI refuses missing lab without falling back', () => {
  const env = { ...process.env };
  delete env.HARNESS_LAB;
  const run = spawnSync(process.execPath, ['cli.mjs', 'doctor'], {
    cwd: example,
    env,
    encoding: 'utf8',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stdout + run.stderr, /lab\.mjs/);
});
