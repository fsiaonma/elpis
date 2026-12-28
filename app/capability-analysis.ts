import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual, TextDecoder } from 'node:util';
import { type CapabilityDefinition, listCapabilities, selectCapability } from './capability';
import { checkFile, isRelativeFile } from './capability-files';
import { createCapabilitySnapshot, manifest, maxBytes, refs } from './capability-impact';
import { readDefinitions } from './capability-manifest';
import { directImports, parseReferences, sourceFile } from './capability-repomap';

interface Citation {
  category: keyof typeof refs;
  title: string;
  quote: string;
}

export interface CapabilityAnalysis {
  /** 应用根目录下允许分析的源码目录。 */
  sources: readonly string[];
  /** 只在本地定位引用。输出保留公开标题，省略原文。 */
  knowledge?: readonly Citation[];
}

type Definition = CapabilityDefinition & { analysis?: CapabilityAnalysis };
const excluded = new Set(['node_modules', 'dist', 'coverage']);
const ignore = (part: string) => part.startsWith('.') || excluded.has(part.toLowerCase());
// 仅去掉常用的相对前缀，不折叠可能越界的上级目录。
const relative = (file: string) => file.replace(/^\.\//, '');

function fail(code: string): never {
  throw Object.assign(new Error('Capability analysis failed'), { code });
}

function allowed(file: string) {
  return typeof file === 'string' && isRelativeFile(file) && !file.includes('#')
    && !file.split('/').some(ignore);
}

/** 每轮只读本地资料。引用定位与快照摘要使用同一份字节。 */
function workspace() {
  const bytes = new Map<string, Buffer>();
  const parsed = new Map<string, ReturnType<typeof parseReferences>>();
  const folders = new Map<string, string[]>();
  let entries = 0;
  let size = 0;
  const decoder = new TextDecoder('utf-8', { fatal: true });

  function read(reference: string) {
    const file = relative(reference);
    const cached = bytes.get(file);
    if (cached) return cached;
    if (!allowed(file) || (!sourceFile.test(file) && !file.endsWith('.md')) || checkFile(file) !== 'present'
      || lstatSync(file).size > maxBytes || bytes.size >= 512) fail('ANALYSIS_SOURCE_ERROR');
    const data = readFileSync(file);
    size += data.length;
    if (data.length > maxBytes || size > 16 * maxBytes) fail('ANALYSIS_SOURCE_ERROR');
    bytes.set(file, data);
    return data;
  }

  function scan(dir: string): string[] {
    const cached = folders.get(dir);
    if (cached) return cached;
    if (dir !== '.' && (!allowed(dir) || dir.split('/').length > 32 || checkFile(dir, 'directory') !== 'present')) {
      fail('ANALYSIS_SOURCE_ERROR');
    }
    const files: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (++entries > 4096) fail('ANALYSIS_SOURCE_ERROR');
      if (ignore(entry.name)) continue;
      const file = dir === '.' ? entry.name : dir + '/' + entry.name;
      if (entry.isSymbolicLink()) fail('ANALYSIS_SOURCE_ERROR');
      if (entry.isDirectory()) files.push(...scan(file));
      else if (entry.isFile() && sourceFile.test(file)) files.push(file);
    }
    folders.set(dir, files);
    return files;
  }

  function references(file: string) {
    if (!parsed.has(file)) parsed.set(file, parseReferences(file, decoder.decode(read(file))));
    return parsed.get(file)!;
  }

  function collect(definition: CapabilityDefinition, analysis: CapabilityAnalysis) {
    if (!analysis || !Array.isArray(analysis.sources) || !analysis.sources.length || analysis.sources.length > 32) {
      fail('INVALID_ANALYSIS');
    }
    const files = new Set(analysis.sources.flatMap(dir => scan(relative(dir.replace(/\/$/, '')))));
    const target = relative(definition.implementation.split('#', 1)[0]);
    if (!files.has(target)) fail('ANALYSIS_SOURCE_ERROR');
    const imports = directImports(target, files, references);

    const { knowledge = [] } = analysis;
    if (!Array.isArray(knowledge) || knowledge.length > 128) fail('INVALID_CITATION');
    const notes = knowledge.map((note: Citation) => {
      if (!note) fail('INVALID_CITATION');
      const { category, title, quote } = note;
      if (typeof category !== 'string' || !Object.prototype.hasOwnProperty.call(refs, category)
        || typeof title !== 'string' || !title.trim() || title.length > 120
        || typeof quote !== 'string' || !quote.trim() || /[\r\n]/.test(quote)) fail('INVALID_CITATION');
      const file = definition[refs[category]];
      if (!file) fail('INVALID_CITATION');
      const text = decoder.decode(read(file.split('#', 1)[0]));
      const index = text.indexOf(quote);
      if (index < 0 || index !== text.lastIndexOf(quote)) fail('INVALID_CITATION');
      return { category, title, line: text.slice(0, index).split('\n').length };
    });
    return createCapabilitySnapshot(definition, { imports, knowledge: notes }, read);
  }

  return collect;
}

/** 从当前应用的显式分析范围生成完整候选。此接口不写文件。 */
export function generateCapabilitySnapshot(definitions: readonly Definition[] = readDefinitions()) {
  listCapabilities(definitions);
  const collect = workspace();
  const items = definitions.filter(item => item.analysis !== undefined).map(item => {
    const selected = selectCapability(item.id, [item]);
    try {
      return collect(selected, item.analysis!);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code && ['INVALID_ANALYSIS', 'INVALID_CITATION', 'AMBIGUOUS_IMPORT'].includes(code)) fail(code);
      // 解析器和文件系统的异常可能包含未授权的源码片段或本地绝对路径。
      return fail('ANALYSIS_SOURCE_ERROR');
    }
  });
  if (!items.length) fail('ANALYSIS_NOT_CONFIGURED');
  const document = { version: 1 as const, items };
  if (Buffer.byteLength(JSON.stringify(document)) > maxBytes) fail('INVALID_ANALYSIS');
  return document;
}

export function checkCapabilitySnapshot(document: ReturnType<typeof generateCapabilitySnapshot>) {
  const state = checkFile(manifest);
  if (state === 'missing') return 'absent';
  if (state !== 'present') return 'invalid';
  try {
    if (lstatSync(manifest).size > maxBytes) return 'invalid';
    const current = JSON.parse(readFileSync(manifest, 'utf8'));
    return isDeepStrictEqual(current, document) ? 'matched' : 'stale';
  } catch {
    return 'invalid';
  }
}
