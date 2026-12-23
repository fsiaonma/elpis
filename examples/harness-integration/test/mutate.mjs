import fs from 'node:fs';
import path from 'node:path';
import { readJson, writeJson } from '../lib/lab.mjs';

const KEEP = ['freeze.json', 'bind.json', 'meta.json', 'reports', 'target', 'snap-repomap', 'snap-context'];

export function savePristine(session) {
  const dest = path.join(session.dir, 'pristine');
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { mode: 0o700 });
  for (const name of KEEP) {
    const from = path.join(session.dir, name);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(dest, name), { recursive: true });
  }
}

export function restorePristine(session) {
  const src = path.join(session.dir, 'pristine');
  for (const name of KEEP) {
    const current = path.join(session.dir, name);
    fs.rmSync(current, { recursive: true, force: true });
    const from = path.join(src, name);
    if (fs.existsSync(from)) fs.cpSync(from, current, { recursive: true });
  }
}

export async function mutateForTest(session, kind) {
  const repoFile = path.join(session.dir, 'reports', 'repomap.json');
  const ctxFile = path.join(session.dir, 'reports', 'context.json');
  const bindFile = path.join(session.dir, 'bind.json');
  if (kind === 'extra-file') {
    fs.writeFileSync(path.join(session.dir, 'target', 'extra.txt'), 'nope\n');
    return;
  }
  if (kind === 'link') {
    const target = path.join(session.dir, 'target', 'src', 'latency.ts');
    fs.unlinkSync(target);
    fs.symlinkSync('review.ts', target);
    return;
  }
  if (kind === 'wrong-path') {
    fs.renameSync(
      path.join(session.dir, 'target', 'src', 'review.ts'),
      path.join(session.dir, 'target', 'src', 'Review.ts'),
    );
    return;
  }
  if (kind === 'byte-change') {
    const file = path.join(session.dir, 'target', 'src', 'latency.ts');
    fs.writeFileSync(file, `${fs.readFileSync(file, 'utf8')} `);
    return;
  }
  if (kind === 'wrong-source') {
    const bind = readJson(bindFile);
    bind.snapshotDigest = '0'.repeat(64);
    writeJson(bindFile, bind);
    return;
  }
  if (kind === 'invalid-end-line') {
    const report = readJson(ctxFile);
    for (const item of report.knowledge) {
      if (item.evidence?.[0]) item.evidence[0].endLine = 99;
    }
    writeJson(ctxFile, report);
    const bind = readJson(bindFile);
    bind.context.reportDigest = (await import('../lib/digest.mjs')).digestJson(report);
    writeJson(bindFile, bind);
    return;
  }
  if (kind === 'no-edge' || kind === 'wrong-citation') {
    const report = readJson(repoFile);
    if (kind === 'no-edge') {
      for (const graph of report.graphs) graph.edges = [];
    } else {
      for (const claim of report.claims) {
        if (claim.evidence?.[0]) claim.evidence[0].file = 'src/latency.ts';
      }
    }
    writeJson(repoFile, report);
    const bind = readJson(bindFile);
    bind.repomap.reportDigest = (await import('../lib/digest.mjs')).digestJson(report);
    writeJson(bindFile, bind);
    return;
  }
  const report = readJson(ctxFile);
  if (kind === 'stale' || kind === 'contradicted') {
    for (const item of report.knowledge) item.status = kind;
  } else if (kind === 'rejected-only') {
    report.rejected.push(...report.knowledge.map(item => ({ id: item.id, reasons: ['test'] })));
    report.knowledge = [];
  }
  writeJson(ctxFile, report);
  const bind = readJson(bindFile);
  bind.context.reportDigest = (await import('../lib/digest.mjs')).digestJson(report);
  writeJson(bindFile, bind);
}
