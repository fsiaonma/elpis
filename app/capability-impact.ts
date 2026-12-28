import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { describeCapability, listCapabilities, type CapabilityDefinition, type CapabilityView } from './capability';
import { checkFile, isRelativeFile, verifyReferences } from './capability-files';

export const manifest = 'elpis.impact.json';
export const maxBytes = 1024 * 1024;
export const refs = { business_rule: 'rules', decision: 'evidence', business_scenario: 'verify' } as const;

interface ImportSite {
  from: string;
  claimId: string;
  line: number;
}

interface Note {
  category: keyof typeof refs;
  title: string;
  line: number;
}

export interface CapabilityEvidence {
  imports: readonly ImportSite[];
  knowledge: readonly Note[];
}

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

function resolveId(task: string, definitions: readonly CapabilityDefinition[]) {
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

function pathOf(ref: string | undefined) {
  if (!ref) throw new Error('Missing reference');
  return ref.split('#', 1)[0];
}

function location(value: number) {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error('Invalid evidence line');
  return value;
}

// 只接收经应用审阅的公开摘要。目标文件来自声明，不接受外部报告替换。
// 生成端传入双源分析的同一份字节，查询端传入工作区当前字节。
function projectImpact(view: CapabilityView, data: CapabilityEvidence, read: (file: string) => Buffer) {
  if (!Array.isArray(data.imports) || !Array.isArray(data.knowledge)
      || data.imports.length > 128 || data.knowledge.length > 128) throw new Error('Invalid evidence set');
  const to = pathOf(view.implementation);
  const imports = data.imports.map(({ from, claimId, line }: ImportSite) => {
    if (typeof from !== 'string' || typeof claimId !== 'string' || !/^dep-\d+$/.test(claimId)) {
      throw new Error('Invalid dependency');
    }
    return { from, to, claimId, line: location(line) };
  });
  const knowledge = data.knowledge.map(({ category, title, line }: Note) => {
    if (typeof category !== 'string' || !Object.prototype.hasOwnProperty.call(refs, category)
        || typeof title !== 'string' || !title.trim() || title.length > 120) throw new Error('Invalid context');
    return { category, title, file: pathOf(view[refs[category]]), line: location(line) };
  });
  const { id, purpose, contract, implementation, entries, rules, evidence, verify } = view;
  const skills = view.bindings.map(binding => binding.skill);
  const declared = { id, purpose, contract, implementation, entries, skills, rules, evidence, verify };
  const files = new Set([to, ...imports.map(edge => edge.from), ...knowledge.map(note => note.file)]);
  for (const file of files) {
    if (!isRelativeFile(file) || file.includes('#') || !/\.(?:[cm]?[jt]sx?|vue|md)$/i.test(file)) {
      throw new Error('Invalid snapshot path');
    }
  }
  const counts = new Map<string, number>();
  const hashes = Array.from(files).sort().map(file => {
    const bytes = read(file);
    if (bytes.length > maxBytes) throw new Error('Snapshot file too large');
    const text = bytes.toString('utf8');
    counts.set(file, text.split('\n').length - Number(text.endsWith('\n')));
    return [file, createHash('sha256').update(bytes).digest('hex')];
  });
  const snapshot = createHash('sha256').update(JSON.stringify({ declared, imports, knowledge, hashes })).digest('hex');
  const inRange = imports.every(edge => edge.line <= counts.get(edge.from)!)
    && knowledge.every(item => item.line <= counts.get(item.file)!);
  return { snapshot, imports, knowledge, inRange };
}

/** 从已审查的分析结果创建一条公开记录。read 必须仅访问同一受信快照。 */
export function createCapabilitySnapshot(
  definition: CapabilityDefinition, evidence: CapabilityEvidence, read: (file: string) => Buffer,
) {
  const view = describeCapability(definition.id, [definition]);
  const result = projectImpact(view, evidence, read);
  if (!result.inRange) throw new Error('Evidence line outside snapshot');
  return {
    id: view.id, snapshot: result.snapshot,
    imports: result.imports.map(({ from, claimId, line }) => ({ from, claimId, line })),
    knowledge: result.knowledge.map(({ category, title, line }) => ({ category, title, line })),
  };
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

export function inspectImpact(
  task: string,
  definitions: readonly CapabilityDefinition[],
  lookup: (id: string, items: readonly CapabilityDefinition[]) => CapabilityView = describeCapability,
) {
  const view = lookup(resolveId(task, definitions), definitions);
  return { view, impact: loadImpact(view, task), verification: verifyReferences(view) };
}

export type CapabilityImpact = ReturnType<typeof inspectImpact>;
