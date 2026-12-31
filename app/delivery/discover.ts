import { scanDeliverySources } from '../capability/analysis';
import { directImports, parseReferences, sourceFile } from '../capability/repomap';
import { isRelativeFile } from '../capability/files';
import type { CapabilityDefinition, CapabilityView } from '../capability/definition';

export interface DeliveryReference {
  kind: 'entry' | 'caller' | 'test' | 'binding' | 'skill';
  name: string;
  file: string;
  line: number;
  capability?: string;
}

/** Compare two reviewed scopes. Accept only application-selected, shareable source files.
 * Routes are local syntax candidates: prefixes and actual dispatch still need review.
 * Never loads application code or writes the baseline. */
export function discoverDeliveryChanges(input: Readonly<Record<string,string>> | readonly string[],
  definitions: readonly CapabilityDefinition[], views: readonly CapabilityView[],
  baseline: readonly DeliveryReference[] = []) {
  const files: Readonly<Record<string,string>> = Array.isArray(input) ? scanDeliverySources(input) : input as Readonly<Record<string,string>>;
  const gaps = new Set<string>();
  const names = new Set(Object.keys(files).sort());
  const parsed = new Map<string, ReturnType<typeof parseReferences>>();
  const entries = new Set<string>();
  const candidate: DeliveryReference[] = [];
  for (const file of names) {
    if (!sourceFile.test(file) || !isRelativeFile(file) || file.split('/').some(s=>s.startsWith('.'))) {
      throw new TypeError('Invalid source path');
    }
    if (/\.(skill|tool)\.[cm]?[jt]s$/.test(file)) candidate.push({kind:'skill',name:file,file,line:1});
    const refs = parseReferences(file,files[file],(method,path,line)=>{
      if (!path || !/^[\w/.:*-]+$/.test(path)) { gaps.add('unresolved'); return; }
      const name = method+' '+path;
      if (entries.has(name)) gaps.add('conflict');
      entries.add(name);
      candidate.push({kind:'entry',name,file,line});
    });
    parsed.set(file,refs);
  }
  const ids = new Set<string>();
  for (const def of definitions) {
    if (ids.has(def.id)) gaps.add('conflict');
    ids.add(def.id);
    const file = def.implementation.split('#')[0];
    if (!names.has(file)) gaps.add('implementation');
    const scan = directImports(file,names,f=>parsed.get(f)!);
    if (scan.dynamic || scan.unresolved) gaps.add('unresolved');
    for (const entry of candidate.filter(c=>c.kind==='entry')) {
      if (!def.entries?.some(name=>name === entry.name || name === entry.file)) continue;
      if (entry.file !== file && !scan.imports.some(site=>site.from === entry.file)) {
        gaps.add('unresolved');
      } else if (entry.capability) {
        gaps.add('conflict');
      } else entry.capability = def.id;
    }
    let tests = 0;
    for (const {from,line} of scan.imports) {
      const test = def.verify?.split('#')[0] === from || /(?:^|\/)tests?\/|\.(?:spec|test)\./.test(from);
      if (test) tests++;
      candidate.push({kind:test?'test':'caller',name:def.id,file:from,line});
    }
    if (!tests) gaps.add('test');
    for (const skill of def.skills ?? []) {
      const matches = views.filter(v=>v.id===def.id).flatMap(v=>v.bindings.filter(b=>b.skill===skill));
      const [binding] = matches;
      if (matches.length > 1 || binding?.verification?.state === 'conflict') gaps.add('conflict');
      if (matches.length !== 1 || binding.registration !== 'registered' || binding.verification?.state !== 'matched' || !binding.agents?.length) {
        gaps.add('binding');
        continue;
      }
      candidate.push({kind:'binding',name:JSON.stringify([def.id,skill,[...binding.agents].sort()]),file,line:0});
    }
  }
  const key = (r: DeliveryReference) => JSON.stringify([r.kind,r.file,r.capability,r.name]);
  const diff = (a: readonly DeliveryReference[],b: readonly DeliveryReference[]) => {
    const counts = new Map<string,number>();
    for (const r of b) counts.set(key(r),(counts.get(key(r)) ?? 0) + 1);
    return a.filter(r=>{
      const n = counts.get(key(r)) ?? 0;
      if (n) counts.set(key(r), n-1);
      return !n;
    });
  };
  return {added:diff(candidate,baseline),removed:diff(baseline,candidate),candidate,gaps:[...gaps]};
}
