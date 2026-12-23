import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { labRoot } from './helpers.mjs';

const example = join(dirname(fileURLToPath(import.meta.url)), '..');
const SYN = { identity: 'synthetic-test', syntheticTest: true };

test('prepare imports two Observe roots and stops at review', { timeout: 60000 }, async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const prepared = await api.prepareSession();
  try {
    assert.equal(prepared.index.observe.status, 'imported');
    assert.equal(prepared.index.review.status, 'pending');
    assert.equal(prepared.index.eval.status, 'unknown');
    assert.ok(prepared.index.observe.projectId);
    assert.notEqual(prepared.index.observe.beforeTraceId, prepared.index.observe.afterTraceId);
    assert.equal(prepared.index.observe.beforeTraceId, prepared.index.before.runId);
    const reread = await api.rereadObserve(prepared.session);
    assert.equal(reread.roots, 2);
    const observe = JSON.parse(readFileSync(join(prepared.session.dir, 'observe.json'), 'utf8'));
    assert.equal(observe.reimportUnchanged, 1);
    assert.equal(prepared.review.items.before.origin.variant.label, 'before');
    assert.equal(prepared.review.items.after.batch.observations[0].output, '1 次超过 200 ms');
    assert.equal(prepared.review.items.before.batch.observations[0].steps[0].error.code, 'SKILL_ERROR');
    assert.equal(prepared.review.items.after.batch.observations[0].steps[0].sandbox, undefined);
    await assert.rejects(() => api.evaluateSession(prepared.session.id));
  } finally {
    await api.cleanSession(prepared.session.id);
  }
});

test('reject expire tamper and wrong source write nothing to Eval', { timeout: 60000 }, async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const prepared = await api.prepareSession();
  const session = prepared.session;
  try {
    await api.reviewSession(session.id, { before: 'reject', after: 'approve' }, SYN);
    await assert.rejects(() => api.evaluateSession(session.id));
    let index = await api.loadIndex(session.id);
    assert.equal(index.eval.beforeRunId, null);

    await api.reviewSession(session.id, { before: 'approve', after: 'approve' }, SYN);
    const reviewFile = join(session.dir, 'review.json');
    const review = JSON.parse(readFileSync(reviewFile, 'utf8'));
    review.expiresAt = new Date(Date.now() - 1000).toISOString();
    writeFileSync(reviewFile, JSON.stringify(review));
    await assert.rejects(() => api.evaluateSession(session.id));

    await api.reviewSession(session.id, { before: 'approve', after: 'approve' }, SYN);
    const previewFile = join(session.dir, 'preview', 'after.json');
    const preview = JSON.parse(readFileSync(previewFile, 'utf8'));
    preview.batch.observations[0].output = 'tampered';
    writeFileSync(previewFile, JSON.stringify(preview));
    await assert.rejects(() => api.evaluateSession(session.id));

    preview.batch.observations[0].output = '1 次超过 200 ms';
    preview.origin.projectId = '00000000-0000-4000-8000-000000000000';
    writeFileSync(previewFile, JSON.stringify(preview));
    await api.reviewSession(session.id, { before: 'approve', after: 'approve' }, SYN);
    preview.origin.projectId = '11111111-0000-4000-8000-000000000000';
    writeFileSync(previewFile, JSON.stringify(preview));
    await assert.rejects(() => api.evaluateSession(session.id));
    index = await api.loadIndex(session.id);
    assert.equal(index.eval.projectId, null);
  } finally {
    await api.cleanSession(session.id);
  }
});

test('approved batches persist, compare, reverse, restart and isolate', { timeout: 90000 }, async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const first = await api.prepareSession();
  const second = await api.prepareSession();
  try {
    await api.reviewSession(first.session.id, { before: 'approve', after: 'approve' }, SYN);
    const evaluated = await api.evaluateSession(first.session.id);
    assert.equal(evaluated.result.compare.success, true);
    assert.equal(evaluated.result.compare.data.common.valid, 1);
    assert.equal(evaluated.result.compare.data.counts.fixed, 1);
    assert.equal(evaluated.result.compare.data.counts.regression, 0);
    assert.equal(evaluated.result.compare.data.counts.incomparable, 0);
    assert.equal(evaluated.result.reverse.data.counts.regression, 1);
    assert.equal(evaluated.result.before.cases[0].rules[0].status, 'passed');
    assert.equal(evaluated.result.before.cases[0].status, 'failed');
    assert.equal(evaluated.result.after.cases[0].status, 'passed');

    const inspected = await api.inspectSession(first.session.id);
    assert.equal(inspected.persisted.valid, 1);
    assert.equal(inspected.source.before.appRunId, first.index.before.runId);
    assert.equal(inspected.source.after.evalRunId, evaluated.index.eval.afterRunId);
    assert.notEqual(inspected.source.before.evalRunId, inspected.source.after.evalRunId);

    await api.reviewSession(second.session.id, { before: 'approve', after: 'approve' }, SYN);
    const other = await api.evaluateSession(second.session.id);
    assert.notEqual(other.index.eval.projectId, evaluated.index.eval.projectId);
    assert.notEqual(other.index.observe.projectId, evaluated.index.observe.projectId);

    const changed = structuredClone(first.review.items.after.batch);
    changed.cases[0].assert.outputContainsAny = ['300 ms'];
    await api.withEval(first.session, async host => {
      const created = await api.createRun(host, { projectId: evaluated.index.eval.projectId }, changed);
      assert.equal(created.body.success, true);
      const refused = await api.compareRuns(host, evaluated.index.eval.afterRunId, created.body.data.runId);
      assert.equal(refused.body.success, false);
      assert.match(String(refused.body.message), /^SNAPSHOT/);

      const planned = structuredClone(first.review.items.after.batch);
      planned.observations[0].steps = [{ type: 'plan' }];
      planned.observations[0].output = '1 次超过 200 ms';
      const planRun = await api.createRun(host, { projectId: evaluated.index.eval.projectId }, planned);
      assert.equal(planRun.body.data.cases[0].rules.find(r => r.rule === 'stepsCalled').status, 'failed');

      const missing = structuredClone(first.review.items.after.batch);
      delete missing.observations[0].steps;
      delete missing.observations[0].output;
      const missRun = await api.createRun(host, { projectId: evaluated.index.eval.projectId }, missing);
      assert.equal(missRun.body.data.cases[0].status, 'insufficient_data');
    });
  } finally {
    await api.cleanSession(first.session.id);
    await api.cleanSession(second.session.id);
  }
});

test('CLI review without synthetic mark refuses non-interactive approval', { timeout: 60000 }, () => {
  labRoot();
  const prep = spawnSync(process.execPath, ['cli.mjs', 'prepare'], {
    cwd: example,
    env: process.env,
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.equal(prep.status, 0, prep.stderr || prep.stdout);
  const sessionId = JSON.parse(prep.stdout).sessionId;
  try {
    const denied = spawnSync(process.execPath, ['cli.mjs', 'review', sessionId], {
      cwd: example,
      env: process.env,
      encoding: 'utf8',
    });
    assert.notEqual(denied.status, 0);
    const approved = spawnSync(process.execPath, [
      'cli.mjs', 'review', sessionId, '--synthetic-test', '--before', 'approve', '--after', 'approve',
    ], { cwd: example, env: process.env, encoding: 'utf8' });
    assert.equal(approved.status, 0, approved.stderr || approved.stdout);
    const evaluated = spawnSync(process.execPath, ['cli.mjs', 'evaluate', sessionId], {
      cwd: example,
      env: process.env,
      encoding: 'utf8',
      timeout: 30000,
    });
    assert.equal(evaluated.status, 0, evaluated.stderr || evaluated.stdout);
    const inspect = spawnSync(process.execPath, ['cli.mjs', 'inspect', sessionId], {
      cwd: example,
      env: process.env,
      encoding: 'utf8',
      timeout: 30000,
    });
    assert.equal(inspect.status, 0, inspect.stderr || inspect.stdout);
    assert.doesNotMatch(inspect.stdout + inspect.stderr, /s_sign|SANDBOX_SERVICE_TOKEN|\/Users\//);
  } finally {
    spawnSync(process.execPath, ['cli.mjs', 'clean', sessionId], { cwd: example, env: process.env });
  }
});

test('partial eval failure keeps confirmed id and does not resend', { timeout: 60000 }, async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const prepared = await api.prepareSession();
  try {
    await api.reviewSession(prepared.session.id, { before: 'approve', after: 'approve' }, SYN);
    await api.withEval(prepared.session, async host => {
      const first = await api.createRun(host, { projectName: `partial-${prepared.session.id}` }, prepared.review.items.before.batch);
      assert.equal(first.body.success, true);
      const kept = first.body.data.runId;
      const bad = await api.createRun(host, { projectId: first.body.data.projectId }, { schemaVersion: 1 });
      assert.equal(bad.body.success, false);
      const listed = await api.listRuns(host, first.body.data.projectId);
      assert.equal(listed.body.data.length, 1);
      assert.equal(listed.body.data[0].runId, kept);
    });
  } finally {
    await api.cleanSession(prepared.session.id);
  }
});
