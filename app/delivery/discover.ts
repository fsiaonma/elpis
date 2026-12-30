import { directImports, parseReferences, sourceFile } from '../capability/repomap';
import { isRelativeFile } from '../capability/files';
import type { CapabilityDefinition, CapabilityView } from '../capability/definition';

export interface DeliveryReference {
  kind: 'entry' | 'caller' | 'test' | 'binding' | 'skill';
  name: string;
  file: string;
  line: number;
}

/** Compare two reviewed scopes. Accept only application-selected, shareable source files.
 * Routes are local syntax candidates: prefixes and actual dispatch still need review.
 * Never loads application code or writes the baseline. */
export function discoverDeliveryChanges(files: Readonly<Record<string,string>>,
  definitions: readonly CapabilityDefinition[], views: readonly CapabilityView[],
  baseline: readonly DeliveryReference[] = []) {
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
    let tests = 0;
    for (const {from,line} of scan.imports) {
      const test = /(?:^|\/)tests?\/|\.(?:spec|test)\./.test(from);
      if (test) tests++;
      candidate.push({kind:test?'test':'caller',name:def.id,file:from,line});
    }
    if (!tests) gaps.add('test');
    for (const skill of def.skills ?? []) {
      const matches = views.filter(v=>v.id===def.id).flatMap(v=>v.bindings.filter(b=>b.skill===skill));
      const [binding] = matches;
      if (matches.length > 1 || binding?.verification?.state === 'conflict') gaps.add('conflict');
      if (matches.length !== 1 || binding.verification?.state !== 'matched' || !binding.agents?.length) {
        gaps.add('binding');
        continue;
      }
      candidate.push({kind:'binding',name:JSON.stringify([def.id,skill,[...binding.agents].sort()]),file,line:0});
    }
  }
  const key = (r: DeliveryReference) => JSON.stringify([r.kind,r.file,r.line,r.name]);
  const diff = (a: readonly DeliveryReference[],b: readonly DeliveryReference[]) => {
    const other = new Set(b.map(key));
    return a.filter(r=>!other.has(key(r)));
  };
  return {added:diff(candidate,baseline),removed:diff(baseline,candidate),candidate,gaps:[...gaps]};
}
