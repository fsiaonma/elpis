/** 应用主动公开的元数据。引用只用于定位，不解析或执行。 */
export interface CapabilityDefinition {
  id: string;
  purpose: string;
  contract: string;
  implementation: string;
  entries?: readonly string[];
  skills?: readonly string[];
  rules?: string;
  evidence?: string;
  verify?: string;
}

export interface CapabilityBinding {
  skill: string;
  /** null 表示未取得声明，空数组表示已检查且没有引用者。 */
  agents: string[] | null;
  registration: 'registered' | 'missing' | 'unknown';
  sources: { agents: string | null; registration: string | null };
}

export interface CapabilityView extends Omit<CapabilityDefinition, 'skills' | 'entries'> {
  source: 'application';
  entries: string[];
  bindings: CapabilityBinding[];
  gaps: ('authorization' | 'execution' | 'acceptance')[];
}

function invalid(): never {
  throw Object.assign(new TypeError('Invalid capability declaration'), { code: 'INVALID_CAPABILITY' });
}

function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) invalid();
  return value;
}

function names(values: readonly string[] = []): string[] {
  if (!Array.isArray(values)) invalid();
  return [...new Set(Array.from(values, text))];
}

function indexDefinitions(definitions: readonly CapabilityDefinition[]) {
  const index = new Map<string, CapabilityDefinition>();
  for (const definition of definitions) {
    const key = text(definition?.id);
    if (index.has(key)) {
      throw Object.assign(new Error('Duplicate capability ID'), { code: 'DUPLICATE_CAPABILITY_ID' });
    }
    index.set(key, definition);
  }
  return index;
}

export function listCapabilities(definitions: readonly CapabilityDefinition[]) {
  return Array.from(indexDefinitions(definitions), ([id, item]) => ({ id, purpose: text(item.purpose) }));
}

/** 一次只读取目标声明的公开字段，不缓存跨应用或跨版本的绑定。 */
export function selectCapability(id: string, definitions: readonly CapabilityDefinition[]) {
  const selected = indexDefinitions(definitions).get(id);
  if (!selected) {
    throw Object.assign(new Error('Capability not found'), { code: 'CAPABILITY_NOT_FOUND' });
  }

  const { purpose, contract, implementation, entries, skills, rules, evidence, verify } = selected;
  return {
    id,
    purpose: text(purpose),
    contract: text(contract),
    implementation: text(implementation),
    entries: names(entries),
    skills: names(skills),
    ...(rules === undefined ? {} : { rules: text(rules) }),
    ...(evidence === undefined ? {} : { evidence: text(evidence) }),
    ...(verify === undefined ? {} : { verify: text(verify) }),
  };
}

export function describeCapability(
  id: string,
  definitions: readonly CapabilityDefinition[],
  bindingFor: (skill: string) => CapabilityBinding = skill => ({
    skill, agents: null, registration: 'unknown', sources: { agents: null, registration: null },
  }),
): CapabilityView {
  const { skills, ...fields } = selectCapability(id, definitions);
  return {
    ...fields,
    source: 'application',
    bindings: skills.map(bindingFor),
    gaps: ['authorization', 'execution', 'acceptance'],
  };
}
