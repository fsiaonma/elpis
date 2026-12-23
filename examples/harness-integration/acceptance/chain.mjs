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
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.lstatSync(full);
    if (stat.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function evalReports(session) {
  return walk(path.join(session.dir, 'eval')).filter(file => /agent-eval/.test(file) || file.endsWith('.json'));
}

async function liveObserve(session) {
  const saved = read(path.join(session.dir, 'observe.json'));
  const host = await startObserveHost(session);
  try {
    const listed = await getJson(`${host.base}/api/projects/${saved.projectId}/traces`);
    assert.equal(listed.body.success, true);
    const items = listed.body.data.items ?? [];
    assert.equal(items.length, 2);
    const details = {};
    for (const item of items) {
      const detail = await getJson(`${host.base}/api/projects/${saved.projectId}/traces/${item.traceId}`);
      assert.equal(detail.body.success, true);
      details[item.traceId] = detail.body.data;
    }
    return { projectId: saved.projectId, items, details };
  } finally {
    await host.close();
  }
}

function skillSpan(detail) {
  const spans = detail.spans ?? detail.steps ?? [];
  return spans.find(span => span.name === dto.skill && span.type === 'skill') ?? spans.find(span => span.name === dto.skill);
}

function cli(args, timeout = 90000) {
  return spawnSync(process.execPath, ['cli.mjs', ...args], {
    cwd: example,
    env: process.env,
    encoding: 'utf8',
    timeout,
  });
}

assert.equal((await api.doctor()).ok, true);

const prepared = await api.prepareSession();
const session = prepared.session;
try {
  const index = await api.loadIndex(session.id);
  assert.equal(index.review.status, 'pending');
  assert.equal(index.eval.status, 'unknown');
  assert.equal(index.eval.beforeRunId, null);
  assert.equal(index.observe.status, 'imported');
  assert.notEqual(index.before.runId, index.after.runId);
  assert.notEqual(index.before.executionId, index.after.executionId);
  assert.equal(index.observe.beforeTraceId, index.before.runId);
  assert.equal(index.observe.afterTraceId, index.after.runId);
  assert.equal(index.before.controlled, true);
  assert.equal(index.after.controlled, true);

  const beforeReceipt = read(path.join(session.dir, 'receipts', 'before.json'));
  const afterReceipt = read(path.join(session.dir, 'receipts', 'after.json'));
  for (const key of ['status', 'serviceCode', 'cleaned', 'output', 'summary']) {
    assert.deepEqual(beforeReceipt[key] ?? null, dto.before[key]);
    assert.deepEqual(afterReceipt[key] ?? null, dto.after[key]);
  }
  assert.equal(beforeReceipt.steps[0].error.code, 'SKILL_ERROR');
  assert.equal('sandbox' in beforeReceipt.steps[0], false);
  assert.equal('sandbox' in afterReceipt.steps[0], false);

  const repo = read(path.join(session.dir, 'reports', 'repomap.json'));
  const ctx = read(path.join(session.dir, 'reports', 'context.json'));
  const graph = repo.graphs.find(g => g.id === repo.sections.dependencies.data.graphId);
  const byId = id => graph.nodes.find(node => node.id === id)?.path;
  const edge = graph.edges.find(e => byId(e.from) === dto.source.from && byId(e.to) === dto.source.to);
  assert.ok(edge);
  const claim = repo.claims.find(c => c.id === edge.claimId && c.source === 'static');
  assert.equal(claim.evidence[0].file, dto.source.from);
  assert.equal(claim.evidence[0].startLine, dto.source.line);
  const knowledge = ctx.knowledge.find(k => k.category === 'convention' && k.status === 'verified');
  assert.equal(knowledge.evidence[0].file, dto.source.document);

  const live = await liveObserve(session);
  assert.equal(live.projectId, index.observe.projectId);
  const beforeDetail = live.details[index.before.runId];
  const afterDetail = live.details[index.after.runId];
  assert.ok(beforeDetail && afterDetail);
  assert.equal(beforeDetail.traceId ?? beforeDetail.id, index.before.runId);
  assert.equal(afterDetail.traceId ?? afterDetail.id, index.after.runId);
  assert.equal(beforeDetail.output, dto.before.output);
  assert.equal(afterDetail.output, dto.after.output);
  const beforeSkill = skillSpan(beforeDetail);
  const afterSkill = skillSpan(afterDetail);
  assert.ok(beforeSkill, 'before skill span missing from Observe');
  assert.ok(afterSkill, 'after skill span missing from Observe');
  assert.equal(beforeSkill.errorCode ?? beforeSkill.error?.code, 'SKILL_ERROR');
  assert.equal(afterSkill.errorCode ?? afterSkill.error?.code ?? null, null);
  assert.equal(beforeSkill.sandbox, undefined);
  assert.equal(afterSkill.sandbox, undefined);
  console.log('observe live', live.items.map(item => [item.traceId, item.status, item.errorCount]).join(' | '));

  const preview = prepared.review.items;
  assert.equal(preview.before.batch.observations[0].steps[0].name, dto.skill);
  assert.equal(preview.before.batch.observations[0].steps[0].error.code, 'SKILL_ERROR');
  assert.equal(preview.after.batch.observations[0].output, dto.after.output);
  assert.equal('origin' in preview.before.batch, false);
  assert.equal(preview.before.origin.projectId, index.observe.projectId);
  assert.equal(preview.before.origin.runId, index.before.runId);
  assert.equal(preview.after.origin.variant.label, 'after');
  assert.equal(preview.before.batch.suite, vector.suite);
  assert.equal(preview.before.batch.cases[0].caseId, vector.caseId);
  assert.notEqual(preview.before.batch.cases[0].caseId, index.before.runId);

  await assert.rejects(() => api.evaluateSession(session.id));
  await api.withEval(session, async host => {
    const listed = await api.listRuns(host, '00000000-0000-4000-8000-000000000000');
    assert.equal(listed.body.success, false);
  });
  const reportsBefore = evalReports(session).filter(file => file.includes(`${path.sep}v1${path.sep}`) || /run/i.test(path.basename(file)));
  console.log('eval files before approval', reportsBefore.length);

  await api.reviewSession(session.id, { before: 'reject', after: 'approve' }, SYN);
  await assert.rejects(() => api.evaluateSession(session.id));
  let current = await api.loadIndex(session.id);
  assert.equal(current.eval.beforeRunId, null);
  assert.equal(current.eval.projectId, null);

  await api.reviewSession(session.id, { before: 'approve', after: 'approve' }, SYN);
  const reviewFile = path.join(session.dir, 'review.json');
  const review = read(reviewFile);
  review.expiresAt = new Date(Date.now() - 1000).toISOString();
  fs.writeFileSync(reviewFile, JSON.stringify(review));
  await assert.rejects(() => api.evaluateSession(session.id));
  current = await api.loadIndex(session.id);
  assert.equal(current.eval.beforeRunId, null);

  await api.reviewSession(session.id, { before: 'approve', after: 'approve' }, SYN);
  const previewFile = path.join(session.dir, 'preview', 'after.json');
  const originalPreview = fs.readFileSync(previewFile);
  const tampered = read(previewFile);
  tampered.batch.observations[0].output = 'tampered';
  fs.writeFileSync(previewFile, JSON.stringify(tampered));
  await assert.rejects(() => api.evaluateSession(session.id));
  fs.writeFileSync(previewFile, originalPreview);
  current = await api.loadIndex(session.id);
  assert.equal(current.eval.beforeRunId, null);

  await api.reviewSession(session.id, { before: 'approve', after: 'approve' }, SYN);
  const evaluated = await api.evaluateSession(session.id);
  assert.equal(evaluated.result.compare.success, true);
  assert.equal(evaluated.result.compare.data.common.valid, dto.comparison.valid);
  assert.equal(evaluated.result.compare.data.counts.fixed, dto.comparison.fixed);
  assert.equal(evaluated.result.compare.data.counts.regression, dto.comparison.regression);
  assert.equal(evaluated.result.compare.data.counts.incomparable, dto.comparison.incomparable);
  assert.equal(evaluated.result.reverse.data.counts.regression, 1);
  assert.equal(evaluated.result.before.cases[0].status, 'failed');
  assert.equal(evaluated.result.after.cases[0].status, 'passed');
  assert.equal(evaluated.result.before.cases[0].rules.find(r => r.rule === 'stepsCalled').status, 'passed');
  assert.equal(evaluated.result.before.cases[0].rules.find(r => r.rule === 'stepsSucceeded').status, 'failed');
  assert.equal(evaluated.result.after.cases[0].rules.every(r => r.status === 'passed'), true);

  const inspected = await api.inspectSession(session.id);
  assert.equal(inspected.persisted.valid, 1);
  assert.equal(inspected.persisted.counts.fixed, 1);
  assert.equal(inspected.source.before.appRunId, index.before.runId);
  assert.equal(inspected.source.after.executionId, index.after.executionId);
  assert.notEqual(inspected.source.before.evalRunId, inspected.source.after.evalRunId);
  console.log('eval', inspected.source.before.evalRunId, inspected.source.after.evalRunId, inspected.persisted.counts);

  await api.withEval(session, async host => {
    const reread = await api.getRun(host, evaluated.index.eval.afterRunId);
    assert.equal(reread.body.success, true);
    assert.equal(reread.body.data.cases[0].status, 'passed');
    const listed = await api.listRuns(host, evaluated.index.eval.projectId);
    assert.equal(listed.body.success, true);
    assert.equal(listed.body.data.length, 2);

    const changed = structuredClone(preview.after.batch);
    changed.cases[0].assert.outputContainsAny = ['300 ms'];
    const created = await api.createRun(host, { projectId: evaluated.index.eval.projectId }, changed);
    assert.equal(created.body.success, true);
    const refused = await api.compareRuns(host, evaluated.index.eval.afterRunId, created.body.data.runId);
    assert.equal(refused.body.success, false);
    assert.match(String(refused.body.message), /^SNAPSHOT/);

    const planned = structuredClone(preview.after.batch);
    planned.observations[0].steps = [{ type: 'plan' }];
    planned.observations[0].output = dto.after.output;
    const planRun = await api.createRun(host, { projectId: evaluated.index.eval.projectId }, planned);
    assert.equal(planRun.body.data.cases[0].rules.find(r => r.rule === 'stepsCalled').status, 'failed');

    const missing = structuredClone(preview.after.batch);
    delete missing.observations[0].steps;
    delete missing.observations[0].output;
    const missRun = await api.createRun(host, { projectId: evaluated.index.eval.projectId }, missing);
    assert.equal(missRun.body.data.cases[0].status, 'insufficient_data');
  });

  const second = await api.prepareSession();
  try {
    await api.reviewSession(second.session.id, { before: 'approve', after: 'approve' }, SYN);
    const other = await api.evaluateSession(second.session.id);
    assert.notEqual(other.index.eval.projectId, evaluated.index.eval.projectId);
    assert.notEqual(other.index.observe.projectId, evaluated.index.observe.projectId);
    console.log('second session isolated');
  } finally {
    await api.cleanSession(second.session.id);
  }
} finally {
  await api.cleanSession(session.id);
}

const cliPrep = cli(['prepare']);
assert.equal(cliPrep.status, 0, cliPrep.stderr || cliPrep.stdout);
const cliId = JSON.parse(cliPrep.stdout).sessionId;
try {
  const denied = cli(['review', cliId], 15000);
  assert.notEqual(denied.status, 0);
  const approved = cli(['review', cliId, '--synthetic-test', '--before', 'approve', '--after', 'approve'], 15000);
  assert.equal(approved.status, 0, approved.stderr || approved.stdout);
  const evaluated = cli(['evaluate', cliId]);
  assert.equal(evaluated.status, 0, evaluated.stderr || evaluated.stdout);
  const inspect = cli(['inspect', cliId]);
  assert.equal(inspect.status, 0, inspect.stderr || inspect.stdout);
  const body = JSON.parse(inspect.stdout);
  assert.equal(body.persisted.valid, dto.comparison.valid);
  assert.doesNotMatch(inspect.stdout + inspect.stderr + evaluated.stdout, /s_sign|SANDBOX_SERVICE_TOKEN|\/Users\//);
  console.log('cli inspect', body.sessionId, body.persisted.counts);
} finally {
  cli(['clean', cliId], 15000);
}

assert.equal(fs.existsSync(path.join(process.env.HARNESS_LAB, 'state')), true);
assert.deepEqual(fs.readdirSync(path.join(process.env.HARNESS_LAB, 'state')), []);
console.log('chain OK');
