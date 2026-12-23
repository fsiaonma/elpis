import { test } from 'node:test';
import assert from 'node:assert/strict';
import vector from '../fixtures/vector.json' with { type: 'json' };
import { labRoot } from './helpers.mjs';
import { runFault } from './faults.mjs';

test('before/after reviewLatency uses real controlled chain', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const session = await api.createSession();
  const runtime = await api.startRuntime();
  try {
    await api.freezeTarget(session, vector.files);
    await api.analyzeSession(session);
    const gate = await api.checkDispatch(session);
    assert.equal(gate.allowed, true);

    const before = await api.runVariant(session, runtime, 'before');
    const after = await api.runVariant(session, runtime, 'after');

    assert.notEqual(before.runId, after.runId);
    assert.ok(before.executionId);
    assert.ok(after.executionId);
    assert.notEqual(before.executionId, after.executionId);
    assert.deepEqual(before.methods, ['POST', 'PUT', 'DELETE']);
    assert.deepEqual(after.methods, ['POST', 'PUT', 'DELETE']);
    assert.equal(before.isolated, true);
    assert.equal(after.isolated, true);
    assert.equal(before.serviceCode, 'SANDBOX_INVALID_SERIES');
    assert.equal(before.cleaned, true);
    assert.equal(before.callError, 'SKILL_ERROR');
    assert.equal(before.output, '计算失败');
    assert.equal(before.steps[0].sandbox, undefined);
    assert.equal(after.status, 'succeeded');
    assert.equal(after.cleaned, true);
    assert.deepEqual(after.summary, { count: 6, thresholdMs: 200, exceededCount: 1, withinBudget: false });
    assert.equal(after.output, '1 次超过 200 ms');
    assert.equal(after.steps[0].sandbox, undefined);
    assert.equal(after.callError, null);
    assert.ok(before.startedAt && before.endedAt && after.startedAt && after.endedAt);
    assert.equal(before.recordKind, '应用侧 Skill 记录');
    assert.doesNotMatch(JSON.stringify(before) + JSON.stringify(after), /token|inputRef|x-sandbox-scope/i);

    const index = await api.loadIndex(session.id);
    const dumped = JSON.stringify(index);
    assert.doesNotMatch(dumped, /x-sandbox-scope|SANDBOX_SERVICE_TOKEN/);
    assert.equal(index.sessionId, session.id);
    assert.equal(index.before.executionId, before.executionId);
    assert.equal(index.after.executionId, after.executionId);
    assert.equal(index.observe.status, 'unknown');
    assert.equal(index.eval.status, 'unknown');
  } finally {
    await runtime.close();
    await api.cleanSession(session.id);
  }
});

test('boundary series 0/199/200 and 200/201', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const runtime = await api.startRuntime();
  try {
    const low = await api.runCsv(runtime, api.serializeCsv(vector.boundaries[0].values, 'after'), 'bound-low');
    const high = await api.runCsv(runtime, api.serializeCsv(vector.boundaries[1].values, 'after'), 'bound-high');
    assert.equal(low.summary.exceededCount, 0);
    assert.equal(low.summary.withinBudget, true);
    assert.equal(high.summary.exceededCount, 1);
    assert.equal(high.summary.withinBudget, false);
  } finally {
    await runtime.close();
  }
});

test('cancel, disable, late, cleanup failure and dual fault stay conservative', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const runtime = await api.startRuntime();
  try {
    const csv = api.serializeCsv(vector.values, 'after');
    const cancelled = await runFault(runtime, 'cancel', csv);
    assert.equal(cancelled.status, 'cancelled');
    assert.equal(cancelled.consumed, false);
    assert.equal(cancelled.cleaned, null);

    const disabled = await runFault(runtime, 'disable', csv);
    assert.equal(disabled.serviceCode, 'SANDBOX_OPERATION_DISABLED');
    assert.equal(disabled.consumed, false);

    const late = await runFault(runtime, 'late', csv);
    assert.equal(late.status, 'timeout');
    assert.equal(late.consumed, false);
    assert.equal(late.summary, undefined);

    const cleanup = await runFault(runtime, 'cleanup', csv);
    assert.equal(cleanup.cleaned, false);
    assert.equal(cleanup.consumed, false);
    assert.equal(cleanup.summary, undefined);
    assert.equal(cleanup.cleanupCode, 'SANDBOX_CLEANUP_FAILED');

    const dual = await runFault(runtime, 'dual', csv);
    assert.equal(dual.consumed, false);
    assert.notEqual(dual.status, 'succeeded');
    assert.equal(dual.serviceCode, 'SANDBOX_INVALID_SERIES');
    assert.equal(dual.cleaned, false);
    assert.equal(dual.cleanupCode, 'SANDBOX_CLEANUP_FAILED');
    assert.equal(dual.summary, undefined);
  } finally {
    await runtime.close();
  }
});

test('blocked dispatch never starts sandbox requests', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const session = await api.createSession();
  const runtime = await api.startRuntime();
  try {
    await api.freezeTarget(session, {
      ...vector.files,
      'src/review.ts': 'export type Review = readonly number[];\n',
    });
    await api.analyzeSession(session);
    const gate = await api.checkDispatch(session);
    assert.equal(gate.allowed, false);
    const before = api.requestCount();
    await assert.rejects(() => api.runVariant(session, runtime, 'after'));
    assert.equal(api.requestCount(), before);
  } finally {
    await runtime.close();
    await api.cleanSession(session.id);
  }
});
