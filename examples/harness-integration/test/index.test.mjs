import { test } from 'node:test';
import assert from 'node:assert/strict';
import vector from '../fixtures/vector.json' with { type: 'json' };
import display from '../fixtures/public.json' with { type: 'json' };
import { labRoot } from './helpers.mjs';

test('minimal index keeps independent ids and omits secrets', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const session = await api.createSession();
  const runtime = await api.startRuntime();
  try {
    await api.freezeTarget(session, vector.files);
    await api.analyzeSession(session);
    await api.runVariant(session, runtime, 'before');
    await api.runVariant(session, runtime, 'after');
    const index = await api.loadIndex(session.id);
    assert.equal(index.schemaVersion, 1);
    assert.ok(index.snapshot.digest);
    assert.ok(index.repomap.reportId);
    assert.ok(index.repomap.claimId);
    assert.ok(index.context.reportId);
    assert.ok(index.context.knowledgeId);
    assert.notEqual(index.repomap.reportId, index.context.reportId);
    assert.notEqual(index.before.runId, index.after.runId);
    assert.notEqual(index.before.executionId, index.after.executionId);
    assert.equal(index.before.controlled, true);
    assert.equal(index.after.controlled, true);
    const text = JSON.stringify(index);
    assert.doesNotMatch(text, /token|inputRef|SANDBOX_SERVICE_TOKEN|\/Users\//);
    assert.equal(index.before.output, display.before.output);
    assert.equal(index.after.output, display.after.output);
    assert.equal('reportPath' in index.repomap, false);
    assert.equal('claims' in index, false);
    const stored = await api.readStoredReport(session.id, 'repomap');
    assert.equal(JSON.parse(stored).id, index.repomap.reportId);
  } finally {
    await runtime.close();
    await api.cleanSession(session.id);
  }
});
