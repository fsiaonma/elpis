import { ModuleRef, NestApplicationContext } from '@nestjs/core';
import {
  describeCapability, type CapabilityBindingOptions, type CapabilityBindingVerification,
  type CapabilityDefinition, type CapabilityView, type RegistrationConflict,
} from '../capability/definition';
import { inspectImpact, type CapabilityImpact, type CapabilityImpactOptions } from '../capability/impact';
import type { AnalysisDefinition } from '../capability/analysis';
import type { JobContext } from '../job/job';
import { AgentScannerService } from './agent/agent-scanner.service';
import { inspectSkillCapability, readCapabilityStamp } from './skill/capability';
import { SkillScannerService } from './skill/skill-scanner.service';

type Context = Pick<JobContext, 'get'>;

// 任一来源不可用时保留另一来源的事实，不转发可能包含私有配置的异常。
function read<T>(lookup: () => T | null): T | null {
  try {
    return lookup();
  } catch {
    return null;
  }
}

function consumersOf(context: Context | undefined, skill: string, verify: boolean) {
  const scanner = context?.get(AgentScannerService);
  if (scanner?.isReady !== true) return null;
  const names: string[] = [];
  for (const entry of scanner.list()) {
    const { name, skills } = entry;
    if (typeof name !== 'string' || !name.trim() || !Array.isArray(skills)) return null;
    if (!skills.includes(skill)) continue;
    if (verify && (scanner.get(name) !== entry || !Array.isArray(entry.tools))) return null;
    names.push(name);
  }
  return { scanner, names };
}

function registrationOf(context: Context | undefined, skill: string) {
  const scanner = context?.get(SkillScannerService);
  if (scanner?.isReady !== true) return null;
  const entry = scanner.get(skill);
  if (entry !== undefined && entry?.name !== skill) return null;
  return { scanner, entry };
}

function verifyBinding(
  skill: string, view: CapabilityView, definitions: readonly CapabilityDefinition[],
  options: CapabilityBindingOptions, agents: ReturnType<typeof consumersOf>, registration: ReturnType<typeof registrationOf>,
): CapabilityBindingVerification {
  const conflicts: RegistrationConflict[] = [];
  let previous: string | undefined;
  for (const [index, item] of definitions.entries()) {
    const { skills } = item;
    if (skills === undefined) continue;
    if (!Array.isArray(skills)) return { state: 'invalid' };
    if (!skills.includes(skill)) continue;
    const current = `definitions[${index}]`;
    if (previous) conflicts.push({ kind: 'declaration', name: skill, previous, current });
    previous = current;
  }
  if (agents) conflicts.push(...agents.scanner.conflictsFor(skill));
  const duplicate = registration?.scanner.conflict(skill);
  if (duplicate) conflicts.push(duplicate);
  if (conflicts.length) return { state: 'conflict', conflicts };
  if (!registration) return { state: 'unknown' };
  if (!registration.entry) return { state: 'missing' };
  if (!agents) return { state: 'unknown' };

  const expected = readCapabilityStamp({
    id: view.id, implementation: view.implementation, revision: options.expectedRevision,
  });
  if (!expected || typeof registration.entry.execute !== 'function') return { state: 'invalid' };
  const actual = inspectSkillCapability(registration.entry, skill);
  if (typeof actual === 'string') return { state: actual };
  const fields = (['id', 'implementation', 'revision'] as const).filter(key => expected[key] !== actual[key]);
  return fields.length ? { state: 'mismatch', fields } : { state: 'matched' };
}

/** 显式读取本地影响依据。仅从已提供的当前应用取得 Agent 和 Skill 注册事实。 */
export function queryCapabilityImpact(
  task: string,
  definitions: readonly AnalysisDefinition[],
  context?: Context,
  options?: CapabilityImpactOptions,
): CapabilityImpact {
  const binding = options && 'expectedRevision' in options ? options : undefined;
  return inspectImpact(task, definitions, (id, items) => queryCapability(id, items, context, binding), options?.strict);
}

/** 实验性只读查询。可传入现有 Nest 应用或 Job 上下文，不触发扫描、授权或业务调用。 */
export function queryCapability(
  id: string,
  definitions: readonly CapabilityDefinition[],
  context?: Context,
  options?: CapabilityBindingOptions,
): CapabilityView {
  const view = describeCapability(id, definitions);
  // Nest 的应用代理会把可选扫描器缺席当作异常记录，甚至退出进程。
  // 用原生 ModuleRef 进行同范围查找，Job 和调用方自定义的 get 仍按原约定读取。
  if (view.bindings.length && context instanceof NestApplicationContext) {
    const ref = context.get(ModuleRef);
    context = { get: token => ref.get(token, { strict: false }) };
  }
  for (const binding of view.bindings) {
    const { skill } = binding;
    const agents = read(() => consumersOf(context, skill, options !== undefined));
    const registration = read(() => registrationOf(context, skill));
    if (agents) {
      binding.agents = agents.names;
      binding.sources.agents = 'AgentScannerService.list';
    }
    if (registration) {
      binding.registration = registration.entry ? 'registered' : 'missing';
      binding.sources.registration = 'SkillScannerService.get';
    }
    if (options !== undefined) {
      binding.verification = read(() => verifyBinding(skill, view, definitions, options, agents, registration))
        ?? { state: 'unknown' };
    }
  }
  return view;
}
