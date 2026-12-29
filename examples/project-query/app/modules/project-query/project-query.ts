import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  bindCapability, ConfigService, loadCapabilityDefinition, ProjectService,
} from '@fsiaonma/elpis/nest';

interface ProjectPolicy {
  canRead(userId: string, projKey: string): boolean | Promise<boolean>;
  includeHomePage?: boolean;
}

function summary(row: Record<string, unknown>, includeHomePage: boolean) {
  const fields = ['key', 'modelKey', 'name', 'desc'];
  if (includeHomePage) fields.push('homePage');
  const result: Record<string, string> = {};
  for (const field of fields) {
    const value = row[field];
    if (value === undefined) continue;
    if (typeof value !== 'string') throw new TypeError('Invalid project field');
    result[field] = value;
  }
  return result;
}

@Injectable()
export class ProjectQuery {
  readonly capability;

  constructor(ref: ModuleRef, config: ConfigService) {
    const policy = config.get('projectQuery') as ProjectPolicy | undefined;
    this.capability = bindCapability(loadCapabilityDefinition('project.query'), {
      parse(value) {
        if (typeof value !== 'string' || !value.trim()) throw new TypeError('Invalid key');
        return value;
      },
      authorize(key, userId: string | undefined) {
        if (typeof userId !== 'string' || !userId.trim() || !policy) return false;
        return policy.canRead(userId, key);
      },
      execute(key) {
        const row = ref.get(ProjectService, { strict: false }).get(key);
        return row?.key === key ? row : undefined;
      },
      present: row => summary(row, policy?.includeHomePage === true),
    });
  }

  // 由已认证的服务端入口创建。单例不保存当前用户，也不把服务或请求交给模型。
  agentContext(userId: string | undefined) {
    return { queryProject: (key: unknown) => this.capability.invoke(key, userId) };
  }
}
