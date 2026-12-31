import { lstatSync, readFileSync } from 'node:fs';
import { describeCapability, listCapabilities, type CapabilityBindingOptions, type CapabilityDefinition, type CapabilityView } from './definition';
import { checkFile, verifyReferences } from './files';
import { manifest, maxBytes, projectImpact, type ImportSite, type Note } from './evidence';
import { analysisErrorCode, analyzeCapability, type AnalysisDefinition } from './analysis';

type Impact =
  | { state: 'absent' | 'invalid' | 'stale' | 'unavailable' }
  | {
      state: 'matched';
      source: typeof manifest;
      snapshot: string;
      imports: (ImportSite & { to: string })[];
      knowledge: (Note & { file: string })[];
    };

// 中文按相邻双字检索，不依赖 ICU 词典、模型或外部索引。
function terms(text: string) {
  const tokens = new Set<string>();
  for (const word of text.toLowerCase().match(/\p{Script=Han}+|[a-z0-9_-]+/gu) ?? []) {
    if (/^[a-z0-9_-]/.test(word)) tokens.add(word);
    else {
      const chars = Array.from(word);
      for (let i = 1; i < chars.length; i++) tokens.add(chars[i - 1] + chars[i]);
    }
  }
  return tokens;
}

function relevance(task: string, exclude = '') {
  const words = terms(task);
  for (const word of terms(exclude)) words.delete(word);
  return (text: string) => {
    let hits = 0;
    for (const word of terms(text)) if (words.has(word)) hits++;
    return hits;
  };
}

export function resolveId(task: string, definitions: readonly CapabilityDefinition[]) {
  const candidates = listCapabilities(definitions);
  if (candidates.some(item => item.id === task)) return task;
  if (/^[\w-]+(?:\.[\w-]+)+$/.test(task)) return task; // 未知的点分 ID 交给精确查询处理
  const score = relevance(task);
  const ranked = candidates.map(item => ({ id: item.id, score: score(item.purpose) }))
    .filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  if (!ranked.length) throw Object.assign(new Error('Capability not found'), { code: 'CAPABILITY_NOT_FOUND' });
  if (ranked[0].score === ranked[1]?.score) {
    throw Object.assign(new Error('Ambiguous capability'), { code: 'AMBIGUOUS_CAPABILITY' });
  }
  return ranked[0].id;
}

class UnavailableEvidence extends Error {}

function readLocal(file: string) {
  try {
    if (checkFile(file) === 'present' && lstatSync(file).size <= maxBytes) return readFileSync(file);
  } catch {
    // 读取中被删除或失去权限也不返回旧依据。
  }
  throw new UnavailableEvidence();
}

function loadImpact(view: CapabilityView, task: string): Impact {
  const state = checkFile(manifest);
  if (state === 'missing') return { state: 'absent' };
  if (state !== 'present') return { state: 'invalid' };
  try {
    if (lstatSync(manifest).size > maxBytes) return { state: 'invalid' };
    const document = JSON.parse(readFileSync(manifest, 'utf8'));
    if (document.version !== 1 || !Array.isArray(document.items)) return { state: 'invalid' };
    const rows = document.items.filter((item: { id: string }) => item?.id === view.id);
    if (!rows.length) return { state: 'absent' };
    if (rows.length !== 1 || typeof rows[0].snapshot !== 'string') return { state: 'invalid' };
    const { snapshot, imports, knowledge, inRange } = projectImpact(view, rows[0], readLocal);
    if (snapshot !== rows[0].snapshot) return { state: 'stale' };
    if (!inRange) return { state: 'invalid' };
    // 已用于定位能力的通用词不应压过具体的维护意图。
    const score = relevance(task, view.purpose);
    knowledge.sort((a, b) => score(b.title) - score(a.title));
    return { state: 'matched', source: manifest, snapshot, imports, knowledge };
  } catch (error) {
    return { state: error instanceof UnavailableEvidence ? 'unavailable' : 'invalid' };
  }
}

/** 独立选择重扫和版本核验。重扫不执行应用或修改快照。 */
export type CapabilityImpactOptions = { strict: boolean } | (CapabilityBindingOptions & { strict?: boolean });

interface Coverage {
  mode: 'quick' | 'strict';
  recorded: Impact['state'];
  rescan: 'not-run' | 'not-configured' | 'failed' | 'completed';
  limits: string[];
  scan?: ReturnType<typeof analyzeCapability>['scan'];
  elapsedMs?: number;
  error?: string;
}

function assess(recorded: Impact, definition: AnalysisDefinition, strict: boolean, onScan?: (notes: Note[]) => void) {
  const coverage: Coverage = {
    mode: strict ? 'strict' : 'quick', recorded: recorded.state, rescan: 'not-run',
    limits: ['outside-sources', 'ignored-files', 'packages-and-aliases', 'indirect', 'uncited-references', 'runtime'],
  };
  if (!strict) {
    coverage.limits.push('new-callers', 'dynamic');
    return { impact: recorded, coverage };
  }

  // 重扫只提供复核依据。任何失败都不能将已失效或未审阅的位置作为当前事实返回。
  const start = performance.now();
  let impact: Impact = recorded;
  try {
    const { item, scan } = analyzeCapability(definition);
    coverage.rescan = 'completed';
    coverage.scan = scan;
    onScan?.(item.knowledge);
    if (recorded.state === 'matched') {
      if (recorded.snapshot !== item.snapshot) impact = { state: 'stale' };
      else if (scan.dynamic || scan.unresolved || scan.uncoveredEntries) impact = { state: 'unavailable' };
    }
  } catch (error) {
    coverage.error = analysisErrorCode(error);
    coverage.rescan = coverage.error === 'ANALYSIS_NOT_CONFIGURED' ? 'not-configured' : 'failed';
    if (recorded.state === 'matched') impact = { state: 'unavailable' };
  }
  coverage.elapsedMs = Math.round(performance.now() - start);
  return { impact, coverage };
}

export function inspectImpact(
  task: string,
  definitions: readonly AnalysisDefinition[],
  lookup: (id: string, items: readonly CapabilityDefinition[]) => CapabilityView = describeCapability,
  strict = false,
  onScan?: (notes: Note[]) => void,
) {
  if (typeof strict !== 'boolean') throw new TypeError('strict must be a boolean');
  const id = resolveId(task, definitions);
  const view = lookup(id, definitions);
  const result = assess(loadImpact(view, task), definitions.find(item => item.id === id)!, strict, onScan);
  return { view, ...result, verification: verifyReferences(view) };
}

export type CapabilityImpact = ReturnType<typeof inspectImpact>;
