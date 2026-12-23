import fs from 'node:fs';
import path from 'node:path';
import { digestJson } from './digest.mjs';
import { readJson, writeJson } from './lab.mjs';

const REVIEW_TTL_MS = 30 * 60 * 1000;
const SYNTHETIC = 'synthetic-test';

export function previewDigest(preview) {
  return digestJson({
    batch: preview.batch,
    origin: preview.origin,
    warnings: preview.warnings,
    output: preview.output,
  });
}

export function loadPreview(session, variant) {
  return readJson(path.join(session.dir, 'preview', `${variant}.json`));
}

export function loadReview(session) {
  const file = path.join(session.dir, 'review.json');
  return fs.existsSync(file) ? readJson(file) : null;
}

export function displayReview(session) {
  const before = loadPreview(session, 'before');
  const after = loadPreview(session, 'after');
  return {
    sessionId: session.id,
    items: {
      before: {
        output: before.output,
        batch: before.batch,
        origin: before.origin,
        warnings: before.warnings,
      },
      after: {
        output: after.output,
        batch: after.batch,
        origin: after.origin,
        warnings: after.warnings,
      },
    },
  };
}

export function recordReview(session, decisions, options = {}) {
  const identity = options.identity;
  if (identity !== SYNTHETIC && identity !== 'human') {
    throw new Error('review identity required');
  }
  if (identity === SYNTHETIC && options.syntheticTest !== true) {
    throw new Error('synthetic review requires explicit test mark');
  }
  const before = loadPreview(session, 'before');
  const after = loadPreview(session, 'after');
  for (const variant of ['before', 'after']) {
    if (decisions[variant] !== 'approve' && decisions[variant] !== 'reject') {
      throw new Error('explicit decision required');
    }
  }
  const review = {
    sessionId: session.id,
    version: 1,
    identity,
    syntheticTest: identity === SYNTHETIC,
    decidedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + REVIEW_TTL_MS).toISOString(),
    before: {
      decision: decisions.before,
      contentDigest: previewDigest(before),
      origin: before.origin,
    },
    after: {
      decision: decisions.after,
      contentDigest: previewDigest(after),
      origin: after.origin,
    },
  };
  writeJson(path.join(session.dir, 'review.json'), review);
  return review;
}

export function assertApproved(session) {
  const review = loadReview(session);
  if (!review) throw new Error('approval missing');
  if (review.sessionId !== session.id || review.version !== 1) throw new Error('approval mismatch');
  if (Date.parse(review.expiresAt) <= Date.now()) throw new Error('approval expired');
  const batches = {};
  for (const variant of ['before', 'after']) {
    const preview = loadPreview(session, variant);
    const item = review[variant];
    if (item.decision !== 'approve') throw new Error('approval rejected');
    if (item.contentDigest !== previewDigest(preview)) throw new Error('approval mismatch');
    if (JSON.stringify(item.origin) !== JSON.stringify(preview.origin)) throw new Error('approval mismatch');
    batches[variant] = preview.batch;
  }
  return { review, batches };
}
