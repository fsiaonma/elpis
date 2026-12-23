import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { loadCopy, SNAPSHOT_LIMITS, withGitCeiling, writeJson, readJson } from './lab.mjs';
import { digestJson, fingerprintDir, inspectTargetTree } from './digest.mjs';
import { currentDigest, loadSession, readFreeze } from './session.mjs';

function reportRepo(manifest, withDigest) {
  const repo = {
    source: manifest.source.kind,
    name: manifest.repoName,
    commit: manifest.commit,
    dirty: manifest.dirty,
  };
  if (withDigest) repo.contentDigest = manifest.contentDigest;
  if (manifest.source.kind === 'local') repo.path = manifest.source.path;
  return repo;
}

async function snapshotProduct(name, target, destDir) {
  const req = loadCopy(name);
  const { createSnapshot } = req('./dist/repo/snapshot');
  const { openSnapshot } = req('./dist/repo/snapshot-reader');
  if (fs.existsSync(destDir)) fs.rmSync(destDir, { recursive: true, force: true });
  const manifest = await withGitCeiling(() => createSnapshot(
    { kind: 'local', path: target },
    { destDir, limits: SNAPSHOT_LIMITS },
  ));
  const snapshot = await openSnapshot(destDir);
  return { req, manifest, snapshot };
}

async function analyzeRepoMap(session, target) {
  const destDir = path.join(session.dir, 'snap-repomap');
  const { req, manifest, snapshot } = await snapshotProduct('repomap', target, destDir);
  const { runStaticAnalysis } = req('./dist/analyzers/static');
  const { createReport, parseReport } = req('./dist/evidence/report');
  const analysis = await runStaticAnalysis(snapshot, 'en');
  const report = createReport({
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    language: 'en',
    repo: reportRepo(manifest, true),
  });
  Object.assign(report.sections, analysis.sections);
  report.claims = analysis.claims;
  report.rejected = analysis.rejected;
  report.graphs = analysis.graphs;
  report.snippets = analysis.snippets;
  report.stats.claims.static = report.claims.filter(c => c.source === 'static').length;
  report.stats.rejected = report.rejected.length;
  parseReport(report);
  const reportPath = path.join(session.dir, 'reports', 'repomap.json');
  writeJson(reportPath, report);
  return {
    reportId: report.id,
    reportDigest: digestJson(report),
    reportPath,
    contentDigest: report.repo.contentDigest,
    manifestDigest: manifest.contentDigest,
    snapshotDigest: fingerprintDir(target),
    source: 'elpis-repomap dist/repo/snapshot → reader → runStaticAnalysis → createReport/parseReport',
  };
}

async function analyzeContext(session, target) {
  const destDir = path.join(session.dir, 'snap-context');
  const { req, manifest, snapshot } = await snapshotProduct('context', target, destDir);
  const { extractConventionHints } = req('./dist/analyzers/conventions');
  const { validateKnowledgeBatch } = req('./dist/knowledge/validate-knowledge');
  const { createContextReport, parseContextReport } = req('./dist/context/report');
  const { assignKnowledgeToSections, recomputeStats } = req('./dist/knowledge/assemble-sections');
  const id = randomUUID();
  const hints = await extractConventionHints(snapshot, id, 'en');
  const { accepted, rejected } = await validateKnowledgeBatch(hints, snapshot, {
    allowedSourceTypes: ['documented', 'static'],
  });
  const report = createContextReport({
    id,
    createdAt: new Date().toISOString(),
    language: 'en',
    repo: {
      name: manifest.repoName,
      source: manifest.source.kind,
      path: manifest.source.path,
      dirty: manifest.dirty,
    },
  });
  report.knowledge.push(...accepted);
  report.rejected.push(...rejected.map(r => ({ id: r.item?.id, reasons: r.reasons })));
  assignKnowledgeToSections(report);
  recomputeStats(report, Date.now());
  parseContextReport(report);
  const reportPath = path.join(session.dir, 'reports', 'context.json');
  writeJson(reportPath, report);
  return {
    reportId: report.id,
    reportDigest: digestJson(report),
    reportPath,
    snapshotDigest: fingerprintDir(target),
    manifestDigest: manifest.contentDigest,
    source: 'elpis-context dist/repo/snapshot → extractConventionHints → validateKnowledgeBatch → createContextReport/parseContextReport',
  };
}

export async function analyzeSession(session, options = {}) {
  const freeze = readFreeze(session);
  const target = path.join(session.dir, 'target');
  const tree = inspectTargetTree(target);
  if (tree.length) throw new Error('snapshot changed before analysis');
  const digest = currentDigest(session);
  if (digest !== freeze.digest) throw new Error('snapshot changed before analysis');
  const bindPath = path.join(session.dir, 'bind.json');
  const previous = fs.existsSync(bindPath) ? readJson(bindPath) : {};
  const only = options.only;
  const reuse = options.reuseReports !== false && previous.snapshotDigest === digest;
  const result = { snapshotDigest: digest };
  if (only !== 'context' && !(reuse && previous.repomap && fs.existsSync(path.join(session.dir, 'reports', 'repomap.json')))) {
    result.repomap = await analyzeRepoMap(session, target);
  } else if (previous.repomap) {
    result.repomap = previous.repomap;
  }
  if (only !== 'repomap' && !(reuse && previous.context && fs.existsSync(path.join(session.dir, 'reports', 'context.json')))) {
    result.context = await analyzeContext(session, target);
  } else if (previous.context && only !== 'repomap') {
    result.context = previous.context;
  }
  if (only === 'repomap') delete result.context;
  if (only === 'context') delete result.repomap;
  if (inspectTargetTree(target).length || currentDigest(session) !== freeze.digest) {
    throw new Error('snapshot changed during analysis');
  }
  writeJson(bindPath, {
    snapshotDigest: digest,
    repomap: result.repomap,
    context: result.context,
  });
  return result;
}

export function readStoredReport(sessionId, which) {
  const session = loadSession(sessionId);
  const file = path.join(session.dir, 'reports', `${which}.json`);
  return fs.readFileSync(file, 'utf8');
}
