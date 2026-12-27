import { Controller, Get, Injectable, Module, Query, Req } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  BaseController, bindCapability, CapabilityError, ConfigService, ProjectService,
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
    this.capability = bindCapability({
      id: 'project.query',
      purpose: '按项目键查询当前用户可见的项目摘要',
      contract: 'projKey: string → ReturnType<typeof summary>',
      implementation: 'app/modules/project-query/project-query.module.ts#ProjectQuery.capability',
      entries: ['GET /api/project-summary'],
      skills: ['project-query'],
      verify: 'test/capability/project-query.test.js',
    }, {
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

@Controller('api/project-summary')
class ProjectSummaryController extends BaseController {
  constructor(private readonly query: ProjectQuery) { super(); }

  @Get()
  async get(@Query('proj_key') key: unknown, @Req() request: { userId?: string }) {
    try {
      return this.success(await this.query.capability.invoke(key, request.userId));
    } catch (error) {
      if (!(error instanceof CapabilityError)) throw error;
      const codes = {
        CAPABILITY_INVALID_INPUT: 442, CAPABILITY_FORBIDDEN: 40301,
        CAPABILITY_NO_RESULT: 40401, CAPABILITY_FAILED: 50000,
      };
      return this.fail(error.code, codes[error.code]);
    }
  }
}

@Module({ controllers: [ProjectSummaryController], providers: [ProjectQuery], exports: [ProjectQuery] })
export class ProjectQueryModule {}
