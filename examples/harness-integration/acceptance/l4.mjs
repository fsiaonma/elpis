import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vector from '../fixtures/vector.json' with { type: 'json' };
import dto from '../fixtures/public.json' with { type: 'json' };
import * as api from '../lib/api.mjs';
import { startObserveHost } from '../lib/hosts.mjs';
import { getJson } from '../lib/http.mjs';

const example = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SYN = { identity: 'synthetic-test', syntheticTest: true };

function cli(args, env = process.env, timeout = 20000) {
  return spawnSync(process.execPath, ['cli.mjs', ...args], {
    cwd: example,
    env,
    encoding: 'utf8',
    timeout,
  });
}

const noLab = { ...process.env };
delete noLab.HARNESS_LAB;
const missing = cli(['doctor'], noLab);
assert.notEqual(missing.status, 0);
assert.match(missing.stderr + missing.stdout, /Prepare an isolated lab first/);
console.log('A1 missing lab blocked');

assert.equal((await api.doctor()).ok, true);
const runtime = await api.startRuntime();
try {
  const cancelled = await runtime.client({
    operation: dto.operation,
    mime: 'text/csv',
    bytes: Buffer.from('200\n'),
    signal: AbortSignal.abort(),
  });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.cleaned, null);
  const disabled = await api.runFault(runtime, 'disable', '200\n');
  assert.notEqual(disabled.status, 'succeeded');
  const dual = await api.runFault(runtime, 'dual', api.serializeCsv([90], 'before'));
  assert.equal(dual.consumed, false);
  const late = await api.runFault(runtime, 'late', '90\n120\n');
  assert.notEqual(late.status, 'succeeded');
  console.log('A3 cancel/disable/dual/late conservative');
} finally {
  await runtime.close();
}

const first = await api.prepareSession();
const second = await api.prepareSession();
try {
  const host = await startObserveHost(first.session);
  try {
    const listed = await getJson(`${host.base}/api/projects/${first.index.observe.projectId}/traces`);
    assert.equal(listed.body.data.items.length, 2);
    const before = await getJson(`${host.base}/api/projects/${first.index.observe.projectId}/traces/${first.index.before.runId}`);
    const after = await getJson(`${host.base}/api/projects/${first.index.observe.projectId}/traces/${first.index.after.runId}`);
    assert.equal(before.body.data.output, dto.before.output);
    assert.equal(after.body.data.output, dto.after.output);
    const beforeSkill = (before.body.data.spans ?? []).find(span => span.name === dto.skill);
    assert.equal(beforeSkill.errorCode, 'SKILL_ERROR');
    assert.equal(beforeSkill.sandbox, undefined);
    console.log('A4 native Observe HTTP', listed.body.data.items.length);
  } finally {
    await host.close();
  }

  await api.reviewSession(first.session.id, { before: 'approve', after: 'approve' }, SYN);
  const raced = await Promise.allSettled([
    api.evaluateSession(first.session.id),
    api.evaluateSession(first.session.id),
  ]);
  const ok = raced.filter(item => item.status === 'fulfilled');
  const bad = raced.filter(item => item.status === 'rejected');
  assert.equal(ok.length, 1);
  assert.equal(bad.length, 1);
  assert.match(String(bad[0].reason?.message ?? bad[0].reason), /session busy|approval/);
  const evaluated = ok[0].value;
  assert.equal(evaluated.result.compare.data.common.valid, 1);
  assert.equal(evaluated.result.compare.data.counts.fixed, 1);

  await api.reviewSession(second.session.id, { before: 'approve', after: 'approve' }, SYN);
  const other = await api.evaluateSession(second.session.id);
  assert.notEqual(other.index.eval.projectId, evaluated.index.eval.projectId);

  const inspected = await api.inspectSession(first.session.id);
  assert.equal(inspected.persisted.beforeStatus, 'failed');
  assert.equal(inspected.persisted.afterStatus, 'passed');
  await api.withEval(first.session, async evalHost => {
    const report = await api.getRun(evalHost, evaluated.index.eval.afterRunId);
    assert.equal(report.body.success, true);
    assert.equal(report.body.data.runId ?? evaluated.index.eval.afterRunId, evaluated.index.eval.afterRunId);
    const cmp = await api.compareRuns(evalHost, evaluated.index.eval.beforeRunId, evaluated.index.eval.afterRunId);
    assert.equal(cmp.body.data.counts.fixed, dto.comparison.fixed);
    console.log('A5 native Eval HTTP reread', evaluated.index.eval.afterRunId);
  });

  const again = await api.evaluateSession(first.session.id);
  assert.equal(again.index.eval.beforeRunId, evaluated.index.eval.beforeRunId);
  assert.equal(again.index.eval.afterRunId, evaluated.index.eval.afterRunId);
  console.log('A5 repeat evaluate kept ids');
} finally {
  await api.cleanSession(first.session.id);
  await api.cleanSession(second.session.id);
}

assert.deepEqual(fs.readdirSync(path.join(process.env.HARNESS_LAB, 'state')), []);
console.log('l4 independent OK', vector.caseId);
