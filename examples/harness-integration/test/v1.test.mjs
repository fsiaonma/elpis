import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vector from '../fixtures/vector.json' with { type: 'json' };
import { labRoot, VECTOR_RULE } from './helpers.mjs';
import { mutateForTest, restorePristine, savePristine } from './mutate.mjs';

test('dual analysis binds both reports to the same frozen snapshot', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const session = await api.createSession();
  try {
    const frozen = await api.freezeTarget(session, vector.files);
    assert.equal(frozen.files.length, 3);
    const analysis = await api.analyzeSession(session);
    assert.ok(analysis.repomap.reportId);
    assert.ok(analysis.context.reportId);
    assert.notEqual(analysis.repomap.reportId, analysis.context.reportId);
    assert.equal(analysis.repomap.snapshotDigest, frozen.digest);
    assert.equal(analysis.context.snapshotDigest, frozen.digest);
    assert.equal(analysis.repomap.contentDigest, analysis.repomap.manifestDigest);
    assert.equal(analysis.context.contentDigest, undefined);

    const repoReport = JSON.parse(readFileSync(analysis.repomap.reportPath, 'utf8'));
    const ctxReport = JSON.parse(readFileSync(analysis.context.reportPath, 'utf8'));
    assert.equal(repoReport.id, analysis.repomap.reportId);
    assert.equal(ctxReport.id, analysis.context.reportId);
    assert.notEqual(analysis.repomap.reportPath, analysis.context.reportPath);

    const graphId = repoReport.sections.dependencies.data.graphId;
    const graph = repoReport.graphs.find(g => g.id === graphId);
    const nodes = new Map(graph.nodes.map(n => [n.id, n.path]));
    const edge = graph.edges.find(e => nodes.get(e.from) === 'src/review.ts' && nodes.get(e.to) === 'src/latency.ts');
    assert.ok(edge);
    const claim = repoReport.claims.find(c => c.id === edge.claimId);
    assert.equal(claim.source, 'static');
    assert.equal(claim.evidence[0].file, 'src/review.ts');
    assert.equal(claim.evidence[0].startLine, 1);
    const line = vector.files['src/review.ts'].split('\n')[0];
    assert.equal(line, "import type { Latency } from './latency';");

    const knowledge = ctxReport.knowledge.find(k =>
      k.category === 'convention' && k.sourceType === 'documented' && k.status === 'verified');
    assert.ok(knowledge);
    assert.equal(knowledge.evidence[0].file, 'CONTRIBUTING.md');
    const contrib = vector.files['CONTRIBUTING.md'].trim();
    assert.equal(contrib, VECTOR_RULE);

    const gate = await api.checkDispatch(session);
    assert.equal(gate.allowed, true);
    assert.equal(api.requestCount(), 0);
  } finally {
    await api.cleanSession(session.id);
  }
});

test('dispatch counterexamples stay at zero sandbox requests', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const session = await api.createSession();
  try {
    await api.freezeTarget(session, vector.files);
    await api.analyzeSession(session);
    savePristine(session);
    const before = api.requestCount();

    const cases = [
      'wrong-citation',
      'no-edge',
      'stale',
      'contradicted',
      'rejected-only',
      'wrong-source',
      'byte-change',
      'extra-file',
      'invalid-end-line',
      'link',
      'wrong-path',
    ];
    for (const name of cases) {
      restorePristine(session);
      await mutateForTest(session, name);
      const gate = await api.checkDispatch(session);
      assert.equal(gate.allowed, false, name);
      assert.equal(api.requestCount(), before, name);
    }

    restorePristine(session);
    await api.freezeTarget(session, {
      ...vector.files,
      'CONTRIBUTING.md': 'One integer latency in ms per line. Over budget means >= 200 ms. Exactly 200 ms is within budget.\n',
    });
    await api.analyzeSession(session, { reuseReports: false });
    const ge = await api.checkDispatch(session);
    assert.equal(ge.allowed, false);
    assert.equal(api.requestCount(), before);

    restorePristine(session);
    await api.freezeTarget(session, {
      ...vector.files,
      'CONTRIBUTING.md': 'One integer latency in ms per line. Over budget means strictly > 300 ms. Exactly 300 ms is within budget.\n',
    });
    await api.analyzeSession(session, { reuseReports: false });
    const t300 = await api.checkDispatch(session);
    assert.equal(t300.allowed, false);
    assert.equal(api.requestCount(), before);
  } finally {
    await api.cleanSession(session.id);
  }
});

test('missing one analysis report blocks dispatch', async () => {
  labRoot();
  const api = await import('../lib/api.mjs');
  const session = await api.createSession();
  try {
    await api.freezeTarget(session, vector.files);
    await api.analyzeSession(session, { only: 'repomap' });
    const gate = await api.checkDispatch(session);
    assert.equal(gate.allowed, false);
    assert.equal(api.requestCount(), 0);
  } finally {
    await api.cleanSession(session.id);
  }
});
