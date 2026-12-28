import { createHash } from 'node:crypto';
import { describeCapability, type CapabilityDefinition, type CapabilityView } from './definition';
import { isRelativeFile } from './files';

export const manifest = 'elpis.impact.json';
export const maxBytes = 1024 * 1024;
export const refs = { business_rule: 'rules', decision: 'evidence', business_scenario: 'verify' } as const;

export interface ImportSite {
  from: string;
  claimId: string;
  line: number;
}

export interface Note {
  category: keyof typeof refs;
  title: string;
  line: number;
}

export interface CapabilityEvidence {
  imports: readonly ImportSite[];
  knowledge: readonly Note[];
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
export function projectImpact(view: CapabilityView, data: CapabilityEvidence, read: (file: string) => Buffer) {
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
