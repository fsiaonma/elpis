import fs from 'node:fs';
import path from 'node:path';
import { analyzeSession } from './analyze.mjs';
import { checkDispatch } from './dispatch.mjs';
import { submitApprovedBatches, withEval, getRun, compareRuns, createRun } from './eval.mjs';
import { loadIndexFile, saveIndex } from './index-store.mjs';
import { readJson, writeJson } from './lab.mjs';
import { withSessionLock } from './mutex.mjs';
import { importObserve } from './observe.mjs';
import { assertApproved, displayReview, recordReview } from './review.mjs';
import { startRuntime, runVariant } from './sandbox.mjs';
import { createSession, freezeTarget, loadSession } from './session.mjs';

function vectorFiles() {
  const vector = JSON.parse(fs.readFileSync(new URL('../fixtures/vector.json', import.meta.url), 'utf8'));
  return vector.files;
}

export async function prepareSession() {
  const session = await createSession();
  return withSessionLock(session, async () => {
    await freezeTarget(session, vectorFiles());
    await analyzeSession(session, { reuseReports: false });
    const gate = await checkDispatch(session);
    if (!gate.allowed) throw new Error('dispatch blocked');
    const runtime = await startRuntime();
    try {
      await runVariant(session, runtime, 'before');
      await runVariant(session, runtime, 'after');
    } finally {
      await runtime.close();
    }
    const imported = await importObserve(session);
    const index = loadIndexFile(session);
    index.observe = {
      projectId: imported.observe.projectId,
      beforeTraceId: imported.observe.before.traceId,
      afterTraceId: imported.observe.after.traceId,
      status: 'imported',
    };
    index.review = { status: 'pending', identity: null };
    index.eval = { projectId: null, beforeRunId: null, afterRunId: null, status: 'unknown' };
    saveIndex(session, index);
    writeJson(path.join(session.dir, 'prepare.json'), {
      sessionId: session.id,
      status: 'pending-review',
      observe: index.observe,
    });
    return { session, index, review: displayReview(session) };
  });
}

export async function reviewSession(sessionId, decisions, options = {}) {
  const session = loadSession(sessionId);
  return withSessionLock(session, async () => {
    const review = recordReview(session, decisions, options);
    const index = loadIndexFile(session);
    index.review = {
      status: decisions.before === 'approve' && decisions.after === 'approve' ? 'approved' : 'rejected',
      identity: review.identity,
      before: decisions.before,
      after: decisions.after,
    };
    saveIndex(session, index);
    return review;
  });
}

export async function evaluateSession(sessionId) {
  const session = loadSession(sessionId);
  return withSessionLock(session, async () => {
    const { batches } = assertApproved(session);
    const result = await submitApprovedBatches(session, batches);
    const index = loadIndexFile(session);
    index.eval = {
      projectId: result.state.projectId,
      beforeRunId: result.state.beforeRunId,
      afterRunId: result.state.afterRunId,
      status: 'compared',
      valid: result.compare.data?.common?.valid ?? null,
      fixed: result.compare.data?.counts?.fixed ?? null,
      regression: result.compare.data?.counts?.regression ?? null,
      incomparable: result.compare.data?.counts?.incomparable ?? null,
    };
    saveIndex(session, index);
    writeJson(path.join(session.dir, 'compare.json'), {
      forward: {
        success: result.compare.success,
        valid: result.compare.data?.common?.valid ?? null,
        counts: result.compare.data?.counts ?? null,
      },
      reverse: {
        success: result.reverse.success,
        counts: result.reverse.data?.counts ?? null,
      },
    });
    return { index, result };
  });
}

export async function inspectSession(sessionId) {
  const session = loadSession(sessionId);
  const index = loadIndexFile(session);
  const observe = fs.existsSync(path.join(session.dir, 'observe.json'))
    ? readJson(path.join(session.dir, 'observe.json'))
    : null;
  const review = fs.existsSync(path.join(session.dir, 'review.json'))
    ? readJson(path.join(session.dir, 'review.json'))
    : null;
  const compare = fs.existsSync(path.join(session.dir, 'compare.json'))
    ? readJson(path.join(session.dir, 'compare.json'))
    : null;
  let persisted = null;
  if (index.eval?.beforeRunId && index.eval?.afterRunId) {
    persisted = await withEval(session, async host => {
      const before = await getRun(host, index.eval.beforeRunId);
      const after = await getRun(host, index.eval.afterRunId);
      const comparison = await compareRuns(host, index.eval.beforeRunId, index.eval.afterRunId);
      return {
        before: before.body.data,
        after: after.body.data,
        compare: comparison.body.data,
      };
    });
  }
  return {
    sessionId,
    index,
    observe: observe && {
      projectId: observe.projectId,
      roots: observe.roots,
      reimportUnchanged: observe.reimportUnchanged,
      before: observe.before,
      after: observe.after,
    },
    review: review && {
      status: index.review.status,
      identity: review.identity,
      expiresAt: review.expiresAt,
    },
    compare,
    persisted: persisted && {
      beforeStatus: persisted.before?.cases?.[0]?.status ?? null,
      afterStatus: persisted.after?.cases?.[0]?.status ?? null,
      valid: persisted.compare?.common?.valid ?? null,
      counts: persisted.compare?.counts ?? null,
    },
    source: {
      before: {
        appRunId: index.before.runId,
        executionId: index.before.executionId,
        observeTraceId: index.observe.beforeTraceId,
        evalRunId: index.eval.beforeRunId,
      },
      after: {
        appRunId: index.after.runId,
        executionId: index.after.executionId,
        observeTraceId: index.observe.afterTraceId,
        evalRunId: index.eval.afterRunId,
      },
    },
  };
}

export { createRun, withEval };
