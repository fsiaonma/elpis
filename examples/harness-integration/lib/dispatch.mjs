import fs from 'node:fs';
import path from 'node:path';
import { loadCopy, readJson } from './lab.mjs';
import { digestJson, fileSha256, inspectTargetTree, TARGET_FILES } from './digest.mjs';
import { currentDigest, readFreeze } from './session.mjs';

const RULE = 'One integer latency in ms per line. Over budget means strictly > 200 ms. Exactly 200 ms is within budget.';
const IMPORT_LINE = "import type { Latency } from './latency';";

function blocked(reason) {
  return { allowed: false, reason };
}

function readLines(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (text === '') return [];
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.map(line => (line.endsWith('\r') ? line.slice(0, -1) : line));
}

function validRange(lines, evidence) {
  return Number.isInteger(evidence?.startLine)
    && Number.isInteger(evidence?.endLine)
    && evidence.startLine >= 1
    && evidence.endLine >= evidence.startLine
    && evidence.endLine <= lines.length;
}

function rangeText(lines, evidence) {
  return lines.slice(evidence.startLine - 1, evidence.endLine).join('\n');
}

function readManifest(session, which) {
  const file = path.join(session.dir, `snap-${which}`, 'snapshot.json');
  if (!fs.existsSync(file) || fs.lstatSync(file).isSymbolicLink()) return null;
  return readJson(file);
}

function manifestMatchesTarget(session, manifest) {
  if (!manifest || !Array.isArray(manifest.files)) return false;
  const listed = manifest.files.map(file => file.path).sort();
  if (listed.join('\0') !== [...TARGET_FILES].sort().join('\0')) return false;
  for (const entry of manifest.files) {
    if (entry.kind !== 'text' || typeof entry.sha256 !== 'string') return false;
    const target = path.join(session.dir, 'target', entry.path);
    if (fileSha256(target) !== entry.sha256) return false;
  }
  return true;
}

export async function checkDispatch(session) {
  const tree = inspectTargetTree(path.join(session.dir, 'target'));
  if (tree.length) return blocked(tree[0]);
  let freeze;
  let digest;
  try {
    freeze = readFreeze(session);
    digest = currentDigest(session);
  } catch {
    return blocked('snapshot-mismatch');
  }
  if (digest !== freeze.digest) return blocked('snapshot-mismatch');
  if (!Array.isArray(freeze.files) || freeze.files.join('\0') !== TARGET_FILES.join('\0')) {
    return blocked('freeze-files');
  }
  const bindPath = path.join(session.dir, 'bind.json');
  if (!fs.existsSync(bindPath)) return blocked('missing-bind');
  const bind = readJson(bindPath);
  if (bind.snapshotDigest !== digest) return blocked('bind-mismatch');
  const repoFile = path.join(session.dir, 'reports', 'repomap.json');
  const ctxFile = path.join(session.dir, 'reports', 'context.json');
  if (!fs.existsSync(repoFile) || !fs.existsSync(ctxFile) || !bind.repomap || !bind.context) {
    return blocked('missing-report');
  }
  if (fs.lstatSync(repoFile).isSymbolicLink() || fs.lstatSync(ctxFile).isSymbolicLink()) {
    return blocked('link');
  }
  const repoReport = readJson(repoFile);
  const ctxReport = readJson(ctxFile);
  const { parseReport } = loadCopy('repomap')('./dist/evidence/report');
  const { parseContextReport } = loadCopy('context')('./dist/context/report');
  try {
    parseReport(repoReport);
    parseContextReport(ctxReport);
  } catch {
    return blocked('invalid-report');
  }
  if (digestJson(repoReport) !== bind.repomap.reportDigest) return blocked('repomap-report-digest');
  if (digestJson(ctxReport) !== bind.context.reportDigest) return blocked('context-report-digest');
  if (repoReport.id !== bind.repomap.reportId || ctxReport.id !== bind.context.reportId) {
    return blocked('report-id');
  }
  if (bind.repomap.snapshotDigest !== digest || bind.context.snapshotDigest !== digest) {
    return blocked('report-snapshot');
  }
  const repoManifest = readManifest(session, 'repomap');
  const ctxManifest = readManifest(session, 'context');
  if (!manifestMatchesTarget(session, repoManifest) || !manifestMatchesTarget(session, ctxManifest)) {
    return blocked('manifest-files');
  }
  if (repoManifest.contentDigest !== bind.repomap.manifestDigest) return blocked('manifest-digest');
  if (repoReport.repo?.contentDigest !== bind.repomap.contentDigest) return blocked('repomap-digest');
  if (repoReport.repo?.contentDigest !== bind.repomap.manifestDigest) return blocked('repomap-digest');
  if (repoReport.repo?.source !== 'local' || ctxReport.repo?.source !== 'local') return blocked('source');
  if (bind.repomap.source && !String(bind.repomap.source).includes('elpis-repomap')) return blocked('source');
  if (bind.context.source && !String(bind.context.source).includes('elpis-context')) return blocked('source');

  const graphId = repoReport.sections?.dependencies?.data?.graphId;
  const graph = (repoReport.graphs ?? []).find(g => g.id === graphId);
  if (!graph) return blocked('no-graph');
  const nodes = new Map((graph.nodes ?? []).map(n => [n.id, n.path]));
  const edge = (graph.edges ?? []).find(e =>
    nodes.get(e.from) === 'src/review.ts' && nodes.get(e.to) === 'src/latency.ts');
  if (!edge) return blocked('no-edge');
  const acceptedIds = new Set(repoReport.sections?.dependencies?.claimIds ?? []);
  const claim = (repoReport.claims ?? []).find(c => c.id === edge.claimId);
  if (!claim || claim.source !== 'static' || !acceptedIds.has(claim.id)) return blocked('claim');
  if ((repoReport.rejected ?? []).some(item => item.id === claim.id || item.claim?.id === claim.id)) {
    return blocked('claim');
  }
  const evidence = claim.evidence?.[0];
  const reviewLines = readLines(path.join(session.dir, 'target', 'src', 'review.ts'));
  if (!evidence || evidence.file !== 'src/review.ts' || !validRange(reviewLines, evidence)) {
    return blocked('wrong-citation');
  }
  if (evidence.startLine !== 1 || rangeText(reviewLines, evidence).split('\n')[0] !== IMPORT_LINE) {
    return blocked('quote');
  }

  const acceptedKnowledge = (ctxReport.knowledge ?? []).filter(k =>
    k.category === 'convention'
    && k.sourceType === 'documented'
    && k.status === 'verified'
    && k.evidence?.[0]?.file === 'CONTRIBUTING.md');
  if (acceptedKnowledge.length !== 1) return blocked('knowledge');
  const knowledge = acceptedKnowledge[0];
  if ((ctxReport.rejected ?? []).some(item => item.id === knowledge.id)) return blocked('knowledge');
  const sectionIds = ctxReport.sections?.conventions?.knowledgeIds ?? [];
  if (sectionIds.length && !sectionIds.includes(knowledge.id)) return blocked('knowledge');
  const ev = knowledge.evidence[0];
  const contrib = readLines(path.join(session.dir, 'target', 'CONTRIBUTING.md'));
  if (!validRange(contrib, ev)) return blocked('citation-range');
  const cited = rangeText(contrib, ev).trim();
  if (cited !== RULE) return blocked('rule');
  return {
    allowed: true,
    claimId: claim.id,
    knowledgeId: knowledge.id,
    snapshotDigest: digest,
  };
}
