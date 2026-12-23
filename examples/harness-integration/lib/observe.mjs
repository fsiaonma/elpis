import fs from 'node:fs';
import path from 'node:path';
import { writeJson, readJson } from './lab.mjs';
import { startObserveHost } from './hosts.mjs';
import { getJson, postJson } from './http.mjs';

const AGENT = 'harness-review';

function vector() {
  return JSON.parse(fs.readFileSync(new URL('../fixtures/vector.json', import.meta.url), 'utf8'));
}

export function projectTrace(receipt) {
  const step = {
    type: 'skill',
    name: 'review_latency',
    startedAt: receipt.startedAt,
    endedAt: receipt.endedAt,
  };
  if (receipt.callError) step.error = { code: 'SKILL_ERROR' };
  return {
    runId: receipt.runId,
    agentName: AGENT,
    createdAt: receipt.startedAt,
    input: vector().input,
    output: receipt.output,
    steps: [step],
  };
}

async function uploadTrace(base, projectId, fileName, record) {
  const form = new FormData();
  form.append('timingMode', 'interval');
  form.append('files', new Blob([JSON.stringify(record)], { type: 'application/json' }), fileName);
  const response = await fetch(`${base}/api/projects/${projectId}/uploads`, {
    method: 'POST',
    body: form,
    redirect: 'error',
  });
  const body = await response.json();
  if (response.status !== 200 || body.success !== true) throw new Error('observe upload failed');
  return body.data;
}

function previewBody(variant, output) {
  const spec = vector();
  return {
    suite: spec.suite,
    variant: { label: variant },
    caseId: spec.caseId,
    input: spec.input,
    output,
    assert: spec.assert,
  };
}

export async function importObserve(session) {
  fs.mkdirSync(path.join(session.dir, 'observe'), { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(session.dir, 'traces'), { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(session.dir, 'preview'), { recursive: true, mode: 0o700 });
  const before = readJson(path.join(session.dir, 'receipts', 'before.json'));
  const after = readJson(path.join(session.dir, 'receipts', 'after.json'));
  const traces = {
    before: projectTrace(before),
    after: projectTrace(after),
  };
  writeJson(path.join(session.dir, 'traces', 'before.json'), traces.before);
  writeJson(path.join(session.dir, 'traces', 'after.json'), traces.after);

  const host = await startObserveHost(session);
  try {
    const created = await postJson(`${host.base}/api/projects`, { name: `session-${session.id}` });
    if (created.body.success !== true || !created.body.data?.id) throw new Error('observe project failed');
    const projectId = created.body.data.id;
    const first = await uploadTrace(host.base, projectId, 'before.json', traces.before);
    const second = await uploadTrace(host.base, projectId, 'after.json', traces.after);
    const again = await uploadTrace(host.base, projectId, 'before.json', traces.before);
    const listed = await getJson(`${host.base}/api/projects/${projectId}/traces`);
    if (listed.body.success !== true) throw new Error('observe list failed');
    const roots = listed.body.data.items ?? [];
    if (roots.length !== 2) throw new Error('observe root count');
    const details = {};
    const previews = {};
    for (const variant of ['before', 'after']) {
      const runId = traces[variant].runId;
      const detail = await getJson(`${host.base}/api/projects/${projectId}/traces/${runId}`);
      if (detail.body.success !== true) throw new Error('observe detail failed');
      const trace = detail.body.data;
      if (trace.traceId !== runId && trace.id !== runId && trace.runId !== runId) {
        // detail uses stored trace fields; accept traceId
      }
      details[variant] = {
        traceId: trace.traceId ?? runId,
        source: trace.source,
        status: trace.status,
        output: trace.output,
        name: trace.name,
      };
      if (details[variant].traceId !== runId) throw new Error('observe run mismatch');
      const preview = await postJson(
        `${host.base}/api/projects/${projectId}/traces/${runId}/eval-preview`,
        previewBody(variant, traces[variant].output),
      );
      if (preview.body.success !== true) throw new Error('observe preview failed');
      const data = preview.body.data;
      if (data.origin.projectId !== projectId || data.origin.runId !== runId) {
        throw new Error('observe origin mismatch');
      }
      if (data.origin.suite !== vector().suite || data.origin.caseId !== vector().caseId) {
        throw new Error('observe origin mismatch');
      }
      if (data.origin.variant?.label !== variant) throw new Error('observe origin mismatch');
      if (JSON.stringify(data.batch).includes(projectId) || 'origin' in data.batch) {
        throw new Error('batch contains origin');
      }
      previews[variant] = {
        batch: data.batch,
        origin: data.origin,
        warnings: data.warnings ?? [],
        output: traces[variant].output,
      };
      writeJson(path.join(session.dir, 'preview', `${variant}.json`), previews[variant]);
    }
    const observe = {
      projectId,
      created: (first.created ?? 0) + (second.created ?? 0),
      reimportUnchanged: again.unchanged ?? 0,
      roots: roots.length,
      before: details.before,
      after: details.after,
    };
    writeJson(path.join(session.dir, 'observe.json'), observe);
    return { observe, previews };
  } finally {
    await host.close();
  }
}

export async function rereadObserve(session) {
  const saved = readJson(path.join(session.dir, 'observe.json'));
  const host = await startObserveHost(session);
  try {
    const listed = await getJson(`${host.base}/api/projects/${saved.projectId}/traces`);
    const items = listed.body.data.items ?? [];
    return { projectId: saved.projectId, roots: items.length, items };
  } finally {
    await host.close();
  }
}
