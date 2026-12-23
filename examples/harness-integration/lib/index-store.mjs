import path from 'node:path';
import fs from 'node:fs';
import { readJson, writeJson } from './lab.mjs';
import { loadSession } from './session.mjs';

export function emptyIndex(sessionId) {
  return {
    schemaVersion: 1,
    sessionId,
    snapshot: { digest: null, files: ['CONTRIBUTING.md', 'src/latency.ts', 'src/review.ts'] },
    repomap: { reportId: null, reportDigest: null, claimId: null, contentDigest: null, status: 'unknown' },
    context: { reportId: null, reportDigest: null, knowledgeId: null, status: 'unknown' },
    before: { variant: 'before', runId: null, executionId: null, controlled: true, status: 'unknown' },
    after: { variant: 'after', runId: null, executionId: null, controlled: true, status: 'unknown' },
    observe: { projectId: null, beforeTraceId: null, afterTraceId: null, status: 'unknown' },
    review: { status: 'unknown', identity: null },
    eval: { projectId: null, beforeRunId: null, afterRunId: null, status: 'unknown' },
  };
}

export function indexPath(session) {
  return path.join(session.dir, 'index.json');
}

export function loadIndexFile(session) {
  const file = indexPath(session);
  if (!fs.existsSync(file)) return emptyIndex(session.id);
  return readJson(file);
}

export function saveIndex(session, index) {
  const banned = JSON.stringify(index);
  if (/token|inputRef|x-sandbox-scope|SANDBOX_SERVICE_TOKEN/i.test(banned)) {
    throw new Error('index contains forbidden fields');
  }
  writeJson(indexPath(session), index);
}

export async function loadIndex(sessionId) {
  return loadIndexFile(loadSession(sessionId));
}
