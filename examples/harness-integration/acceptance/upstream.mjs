import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import * as api from '../lib/api.mjs';
import vector from '../fixtures/vector.json' with { type: 'json' };
import dto from '../fixtures/public.json' with { type: 'json' };

assert((await api.doctor()).ok);
const runtime = await api.startRuntime();
const scopes = new Set();
const gaps = [];
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
async function deny(session, label) {
  const count = api.requestCount();
  let allowed;
  try { allowed = (await api.checkDispatch(session)).allowed; } catch { allowed = false; }
  if (allowed) { gaps.push(label); return; }
  await assert.rejects(api.runVariant(session, runtime, 'after'));
  assert.equal(api.requestCount(), count, label);
  console.log(label, 'blocked; zero additional requests');
}
async function replay(files, reason) {
  const s = await api.createSession();
  try {
    const frozen = await api.freezeTarget(s, files);
    const { repomap: rm, context: ctx } = await api.analyzeSession(s);
    assert.equal(rm.snapshotDigest, frozen.digest);
    assert.equal(ctx.snapshotDigest, frozen.digest);
    const map = read(rm.reportPath);
    const knowledge = read(ctx.reportPath);
    assert.notEqual(map.id, knowledge.id);
    const graph = map.graphs.find(g => g.id === map.sections.dependencies.data.graphId);
    const byId = id => graph.nodes.find(node => node.id === id)?.path;
    const edge = graph.edges.find(e => byId(e.from) === dto.source.from && byId(e.to) === dto.source.to);
    if (reason) {
      assert.equal(edge, undefined);
      return await deny(s, reason);
    }
    const claim = map.claims.find(c => c.id === edge.claimId && c.source === 'static');
    const item = knowledge.knowledge.find(k => k.category === 'convention' && k.status === 'verified' && k.sourceType === 'documented');
    for (const [e, name, quote] of [[claim.evidence[0], dto.source.from, dto.source.import],
      [item.evidence[0], dto.source.document, dto.source.rule]]) {
      assert.equal(e.file, name);
      assert.equal(e.startLine, 1);
      assert.equal(files[name].split('\n').slice(e.startLine - 1, e.endLine).join('\n').trim(), quote);
    }
    console.log('evidence', frozen.digest, claim.id, item.id);
    for (const variant of ['before', 'after']) {
      const expected = dto[variant];
      const receipt = await api.runVariant(s, runtime, variant);
      assert.equal(receipt.executionId, runtime.executed.at(-1));
      assert.deepEqual(runtime.trace.map(t => t.method), ['POST', 'PUT', 'DELETE']);
      const scope = runtime.trace[0].scopeDigest;
      assert(scope && !scopes.has(scope));
      scopes.add(scope);
      for (const t of runtime.trace) {
        assert.equal(t.scopeDigest, scope);
        if (t.method !== 'POST') assert(t.url.endsWith('/' + receipt.executionId));
        assert(Date.parse(receipt.startedAt) <= t.at && t.at <= Date.parse(receipt.endedAt));
      }
      for (const key of ['status', 'serviceCode', 'cleaned', 'output', 'summary']) {
        assert.deepEqual(receipt[key] ?? null, expected[key]);
      }
      assert.equal(receipt.steps.length, 1);
      assert.equal(receipt.steps[0].name, dto.skill);
      assert.equal(receipt.steps[0].error?.code, variant === 'before' ? 'SKILL_ERROR' : undefined);
      assert(!('sandbox' in receipt.steps[0]));
      console.log(variant, receipt.runId, receipt.executionId, receipt.output, 'cleaned', receipt.cleaned);
    }
    const index = await api.loadIndex(s.id);
    assert.equal(new Set([index.before.runId, index.before.executionId, index.after.runId, index.after.executionId]).size, 4);
    const extra = join(s.dir, 'target', 'extra.txt');
    fs.writeFileSync(extra, 'unexpected');
    await deny(s, 'extra file');
    fs.unlinkSync(extra);
    const original = fs.readFileSync(ctx.reportPath);
    item.evidence[0].endLine = 999;
    fs.writeFileSync(ctx.reportPath, JSON.stringify(knowledge));
    await deny(s, 'invalid end line');
    fs.writeFileSync(ctx.reportPath, original);
    fs.appendFileSync(join(s.dir, 'target', 'src', 'latency.ts'), ' ');
    await deny(s, 'one byte changed');
  } finally { await api.cleanSession(s.id); }
}
try {
  await replay({ ...vector.files, 'src/review.ts': 'export type Review = readonly number[];\n' }, 'removed edge');
  await replay(vector.files);
  for (const b of vector.boundaries) {
    const r = await api.runCsv(runtime, b.values.join('\n') + '\n', `boundary-${b.values.length}`);
    assert.equal(r.summary.exceededCount, b.values.filter(n => n > 200).length);
    assert.equal(r.summary.withinBudget, b.withinBudget);
    assert.equal(r.cleaned, true);
  }
  const n = api.requestCount();
  const cancelled = await runtime.client({ operation: dto.operation, mime: 'text/csv',
    bytes: Buffer.from('200\n'), signal: AbortSignal.abort() });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.cleaned, null);
  assert.equal(api.requestCount(), n);
  console.log('boundaries and pre-cancel OK; requests', n);
  assert.deepEqual(gaps, [], 'unexpected dispatch permissions: ' + gaps.join(', '));
} finally { await runtime.close(); }
