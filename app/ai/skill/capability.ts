import type { CapabilityStamp } from '../contracts';
import type { SkillDefinition } from './skill.interface';

const label = /^[\w][\w.-]{0,127}$/;
const locator = /^(?:[\w@-][\w.@-]*\/)*[\w@-][\w.@-]*(?:#[\w.$-]+)?$/;

/** 记录和读取共用白名单。不透传整个定义或历史记录的额外字段。 */
export function readCapabilityStamp(value: unknown): CapabilityStamp | undefined {
  if (!value || typeof value !== 'object') return;
  const { id, implementation, revision } = value as Partial<CapabilityStamp>;
  if (typeof id !== 'string' || !label.test(id)
    || typeof revision !== 'string' || !label.test(revision)
    || typeof implementation !== 'string' || implementation.length > 512 || !locator.test(implementation)) return;
  return { id, implementation, revision };
}

export function inspectSkillCapability(skill: SkillDefinition, name: string): CapabilityStamp | 'unmarked' | 'invalid' {
  try {
    const binding = skill.capability;
    if (binding === undefined) return 'unmarked';
    if (!binding || skill.name !== name) return 'invalid';
    const { definition, revision } = binding;
    const { id, implementation, skills } = definition;
    if (Array.isArray(skills) && skills.includes(name)) {
      return readCapabilityStamp({ id, implementation, revision }) ?? 'invalid';
    }
  } catch {
    // 可选记录配置错误不能阻断旧应用的业务调用。
    return 'invalid';
  }
  return 'invalid';
}

export function captureSkillCapability(skill: SkillDefinition, name: string): CapabilityStamp | undefined {
  const result = inspectSkillCapability(skill, name);
  return typeof result === 'string' ? undefined : result;
}
