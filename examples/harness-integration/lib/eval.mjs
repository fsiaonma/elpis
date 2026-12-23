import fs from 'node:fs';
import path from 'node:path';
import { loadCopy, readJson, writeJson } from './lab.mjs';
import { startEvalHost } from './hosts.mjs';
import { getJson, postJson } from './http.mjs';

function sign() {
  const { signHeaders } = loadCopy('sandbox')('./console/protocol');
  return { ...signHeaders(), proj_key: 'workspace' };
}

function batchBytes(batch) {
  return Buffer.byteLength(JSON.stringify(batch), 'utf8');
}

function assertSafeBatch(batch) {
  const text = JSON.stringify(batch);
  if (batchBytes(batch) > 65536) throw new Error('batch too large');
  if (/origin|synthetic|executionId|SANDBOX_|inputRef|\/Users\//.test(text)) {
    throw new Error('batch contains private fields');
  }
  for (const observation of batch.observations ?? []) {
    for (const step of observation.steps ?? []) {
      const keys = Object.keys(step);
      if (step.type === 'skill' || step.type === 'tool') {
        if (keys.some(key => !['type', 'name', 'error'].includes(key))) throw new Error('step fields');
        if (step.error && (Object.keys(step.error).length !== 1 || !step.error.code)) {
          throw new Error('step error');
        }
      }
    }
  }
}

async function evalFetch(host, method, urlPath, payload) {
  const headers = sign();
  if (method === 'GET') return getJson(`${host.base}${urlPath}`, headers);
  return postJson(`${host.base}${urlPath}`, payload, headers);
}

export async function withEval(session, fn) {
  fs.mkdirSync(path.join(session.dir, 'eval'), { recursive: true, mode: 0o700 });
  const host = await startEvalHost(session);
  try {
    const probe = await evalFetch(host, 'GET', '/api/proj/agent-eval/projects');
    if (probe.body.success !== true) throw new Error('eval auth failed');
    return await fn(host);
  } finally {
    await host.close();
  }
}

export async function createRun(host, selection, batch) {
  assertSafeBatch(batch);
  const result = await evalFetch(host, 'POST', '/api/proj/agent-eval/runs', { ...selection, batch });
  return result;
}

export async function getRun(host, runId) {
  return evalFetch(host, 'GET', `/api/proj/agent-eval/runs/${runId}`);
}

export async function listRuns(host, projectId) {
  return evalFetch(host, 'GET', `/api/proj/agent-eval/runs?projectId=${encodeURIComponent(projectId)}`);
}

export async function compareRuns(host, base, candidate) {
  return evalFetch(host, 'GET', `/api/proj/agent-eval/compare?base=${encodeURIComponent(base)}&candidate=${encodeURIComponent(candidate)}`);
}

export async function persistEvalState(session, state) {
  writeJson(path.join(session.dir, 'eval-state.json'), state);
}

export function loadEvalState(session) {
  const file = path.join(session.dir, 'eval-state.json');
  return fs.existsSync(file) ? readJson(file) : { projectId: null, beforeRunId: null, afterRunId: null, writes: 0 };
}

export async function submitApprovedBatches(session, batches) {
  const state = loadEvalState(session);
  return withEval(session, async host => {
    if (!state.beforeRunId) {
      const created = await createRun(host, state.projectId ? { projectId: state.projectId } : { projectName: `eval-${session.id}` }, batches.before);
      if (created.body.success !== true || !created.body.data?.runId) {
        const listed = state.projectId ? await listRuns(host, state.projectId) : { body: { data: [] } };
        throw Object.assign(new Error('eval write uncertain'), { listed: listed.body.data, state });
      }
      state.projectId = created.body.data.projectId;
      state.beforeRunId = created.body.data.runId;
      state.writes += 1;
      await persistEvalState(session, state);
    }
    if (!state.afterRunId) {
      const created = await createRun(host, { projectId: state.projectId }, batches.after);
      if (created.body.success !== true || !created.body.data?.runId) {
        const reread = await getRun(host, state.beforeRunId);
        throw Object.assign(new Error('eval write uncertain'), { kept: state.beforeRunId, reread: reread.body.success, state });
      }
      state.afterRunId = created.body.data.runId;
      state.writes += 1;
      await persistEvalState(session, state);
    }
    const before = await getRun(host, state.beforeRunId);
    const after = await getRun(host, state.afterRunId);
    if (before.body.success !== true || after.body.success !== true) throw new Error('eval reread failed');
    const compare = await compareRuns(host, state.beforeRunId, state.afterRunId);
    const reverse = await compareRuns(host, state.afterRunId, state.beforeRunId);
    return {
      state,
      before: before.body.data,
      after: after.body.data,
      compare: compare.body,
      reverse: reverse.body,
    };
  });
}
