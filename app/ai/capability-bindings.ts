import { describeCapability, type CapabilityDefinition, type CapabilityView } from '../capability/definition';
import { inspectImpact, type CapabilityImpact } from '../capability/impact';
import type { JobContext } from '../job/job';
import { AgentScannerService } from './agent/agent-scanner.service';
import { SkillScannerService } from './skill/skill-scanner.service';

// 任一来源不可用时保留另一来源的事实，不转发可能包含私有配置的异常。
function read<T>(lookup: () => T | null): T | null {
  try {
    return lookup();
  } catch {
    return null;
  }
}

/** 显式读取本地影响依据。仅从已提供的当前应用取得 Agent 和 Skill 注册事实。 */
export function queryCapabilityImpact(
  task: string,
  definitions: readonly CapabilityDefinition[],
  context?: Pick<JobContext, 'get'>,
): CapabilityImpact {
  return inspectImpact(task, definitions, (id, items) => queryCapability(id, items, context));
}

/** 实验性只读查询。可传入现有 Nest 应用或 Job 上下文，不触发扫描、授权或业务调用。 */
export function queryCapability(
  id: string,
  definitions: readonly CapabilityDefinition[],
  context?: Pick<JobContext, 'get'>,
): CapabilityView {
  if (!context) return describeCapability(id, definitions);
  return describeCapability(id, definitions, skill => {
    const agents = read(() => {
      const scanner = context.get(AgentScannerService);
      if (scanner?.isReady !== true) return null;
      const consumers: string[] = [];
      for (const { name, skills } of scanner.list()) {
        // 扫描器返回可变引用，运行时仍要限制输出类型。
        if (typeof name !== 'string' || !name.trim() || !Array.isArray(skills)) return null;
        if (skills.includes(skill)) consumers.push(name);
      }
      return consumers;
    });
    const registered = read(() => {
      const scanner = context.get(SkillScannerService);
      if (scanner?.isReady !== true) return null;
      const entry = scanner.get(skill);
      if (entry === undefined) return false;
      return entry?.name === skill ? true : null;
    });
    return {
      skill,
      agents,
      registration: registered === null ? 'unknown' : registered ? 'registered' : 'missing',
      sources: {
        agents: agents === null ? null : 'AgentScannerService.list',
        registration: registered === null ? null : 'SkillScannerService.get',
      },
    };
  });
}
