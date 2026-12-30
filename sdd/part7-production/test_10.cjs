// Run from a built Elpis checkout. Only synthetic references and local judgments.
const test = require('node:test');
const assert = require('node:assert/strict');
const { triageDeliveryFeedback, replayDeliveryModels } = require('@fsiaonma/elpis/nest');

const candidates = () => require('./op-10-cases.json');

test('two applications and four categories retain the agreed 12 independent slots', () => {
  const slots = candidates();
  assert.equal(slots.length, 12);
  assert.equal(new Set(slots.map(s => s.id)).size, 12);
  for (const [app, expected] of [['rehearsal', [2, 1, 1, 2]], ['chenguang', [1, 2, 2, 1]]]) {
    const group = slots.filter(s => s.app === app);
    assert.deepEqual(['answer', 'access', 'refusal', 'retry'].map(c =>
      group.filter(s => s.category === c).length), expected);
  }
  for (const row of slots) {
    assert.deepEqual(Object.keys(row).sort(), ['app', 'category', 'check', 'id', 'input', 'stop']);
    for (const value of Object.values(row)) assert.ok(typeof value === 'string' && value.trim());
    if (row.category === 'refusal') assert.match(row.stop, /模型调用与写入均为零/);
  }
});

test('a reviewed source and grant are both necessary, including on repeated run IDs', () => {
  const ref = { app: 'rehearsal', scope: 'test-a', capability: 'rehearsal.review',
    revision: 'test-version', runId: 'synthetic-1', candidateId: 'object' };
  const other = { ...ref, candidateId: 'answer' };
  const issue = { author: 'app', reviewer: 'independent', evidence: 'fixture', decision: 'confirmed' };
  const refs = [ref, ref, other, { ...ref, scope: 'test-b' }, { ...ref, revision: 'other' },
    { ...ref, app: 'radar' }, { ...ref, runId: '' }, { ...ref, candidateId: 'missing' },
    { ...ref, candidateId: 'rejected' }, { ...ref, candidateId: 'self' }];
  // Simulated server-controlled authorization and review functions, never read from a feedback form.
  const reads = [];
  const result = triageDeliveryFeedback(refs,
    r => ['app', 'scope', 'revision', 'capability', 'runId'].every(k => r[k] === ref[k]),
    r => {
      reads.push(r.candidateId);
      if (r.candidateId === 'missing') return null;
      if (r.candidateId === 'self') return { ...issue, reviewer: 'app', issue: 'self' };
      return { ...issue, issue: r.candidateId, decision: r.candidateId === 'rejected' ? 'rejected' : 'confirmed' };
    });
  assert.deepEqual(reads, ['object', 'answer', 'missing', 'rejected', 'self']);
  assert.deepEqual(result.counts, { raw: 10, denied: 3, unknown: 3, duplicate: 1, rejected: 1, confirmed: 2 });
  assert.deepEqual(result.issues.map(i => i.issue), ['object', 'answer']);
});

test('even complete category coverage cannot authorize a model comparison', async () => {
  let calls = 0;
  // Dummy facts exercise admission only. No candidate text or answer is used as a model input.
  const cases = candidates().map(({ id, category }) => ({
    id, category, critical: true, revision: 'synthetic', snapshot: 'fixture-' + id, review: 'fixture',
    expected: { calls: [], objects: [], fields: [], answer: null, state: null, writes: 0, notifications: 0 },
  }));
  for (const authorized of [false, true]) {
    const result = await replayDeliveryModels({ cases, before: 'a', after: 'b', mode: 'reviewed',
      maxCost: 0, maxMs: 1000, authorize: () => authorized,
      prepare: () => false, execute: async () => { calls++; throw Error('unexpected execution'); } });
    assert.equal(result.decision, 'hold');
    assert.equal(result.pairs.length, 12);
    assert.ok(result.pairs.every(p => p.change === 'incomparable'));
  }
  assert.equal(calls, 0);
});
