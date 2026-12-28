import { createHash, randomUUID } from 'node:crypto';
import type { Request } from 'express';
import type { ConfigService } from '../config/config.service';
import type { Step } from './contracts';

export type AiAction =
  | { type: 'agent'; agent: string }
  | { type: 'tool-info'; name: string }
  | { type: 'run'; agent: string; threadId?: string }
  | { type: 'delegate'; agent: string; parent: string }
  | { type: 'skill' | 'tool'; agent: string; name: string }
  | { type: 'trace'; runId: string };

export interface RunAccess {
  /** 由应用提供，须能区分租户、主体和权限范围。 */
  scope: string;
  authorize(action: AiAction): boolean | Promise<boolean>;
}

export interface AiHttpAccess extends RunAccess {
  context?: Record<string, unknown>;
  /** 应用决定可以向当前调用者交付的完整回答。 */
  present(output: string, agent: string): string | Promise<string>;
}

export type AiAccessResolver = (request: Request) => AiHttpAccess | null | Promise<AiHttpAccess | null>;

export class AccessDenied extends Error {
  constructor() { super('Access denied'); }
}

export async function allowed(access: RunAccess, action: AiAction): Promise<boolean> {
  try {
    return typeof access.scope === 'string' && !!access.scope.trim() &&
      (await access.authorize(action)) === true;
  } catch {
    return false;
  }
}

export async function resolveAccess(config: ConfigService, request: Request): Promise<AiHttpAccess> {
  const resolve = config.get('ai.access');
  if (resolve === undefined && config.isLocal()) {
    // 仅保留本地单轮示例。每个请求隔离，不提供历史读取能力。
    return {
      scope: randomUUID(),
      authorize: action => action.type !== 'trace' && !(action.type === 'run' && action.threadId),
      present: output => output,
    };
  }
  if (typeof resolve === 'function') {
    try {
      const access: AiHttpAccess | null = await resolve(request);
      if (access && typeof access.scope === 'string' && access.scope.trim() &&
        typeof access.authorize === 'function' && typeof access.present === 'function') {
        // 等待策略期间客户端可能已离开。迟到的许可不能再开启运行或委派。
        const connected = () => !request.res?.destroyed && !request.res?.writableEnded;
        const authorize = access.authorize.bind(access);
        return {
          scope: access.scope, context: access.context,
          authorize: async action => connected() && (await authorize(action)) === true && connected(),
          present: access.present.bind(access),
        };
      }
    } catch {
      // 不将身份来源、策略异常或请求内容带到响应。
    }
  }
  throw new AccessDenied();
}

/** 分区键只用于定位。授权仍由应用作出。 */
export function scopeKey(...parts: string[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

const types = new Set(['plan', 'skill', 'tool', 'observe', 'guardrail', 'delegation', 'final']);
const stepErrors = new Set(['SKILL_ERROR', 'TOOL_ERROR', 'SKILL_NOT_FOUND', 'TOOL_NOT_FOUND',
  'GUARDRAIL_BLOCKED', 'UNKNOWN_ACTION', 'INVALID_ACTION']);
const safeErrors = new Set(['CAPABILITY_FORBIDDEN', 'CAPABILITY_FAILED', 'CAPABILITY_INVALID_INPUT', 'CAPABILITY_NO_RESULT']);

/** 公开步骤只投影运行元数据。子运行详情另按自己的 runId 授权。 */
export function publicStep(step: Step): Step {
  if (!types.has(step.type) || !Number.isSafeInteger(step.iteration)) throw Error('Invalid step');
  const result: Step = { type: step.type, iteration: step.iteration };
  for (const key of ['startedAt', 'endedAt']) {
    if (typeof step[key] === 'number') result[key] = step[key];
  }
  if (step.type === 'delegation') {
    if (typeof step.childRunId === 'string' && /^[\da-f-]{36}$/.test(step.childRunId)) result.childRunId = step.childRunId;
    if (typeof step.status === 'string' && ['running', 'done', 'failed', 'aborted'].includes(step.status)) {
      result.status = step.status;
    }
    result.steps = [];
  }
  // 保留本层已核准的操作名与准确错误类别，避免 Eval 将未注册误判为已执行。
  if ((step.type === 'skill' || step.type === 'tool') && !step.parentRunId && typeof step.name === 'string') {
    result.name = step.name;
  }
  if (step.error) {
    const { code, message } = step.error as { code?: string; message?: string };
    const safe = code && stepErrors.has(code) ? code : 'EXECUTION_FAILED';
    result.error = { code: safe, message: message && safeErrors.has(message) ? message : safe };
  }
  return result;
}

export function safeExecutionError(error: unknown, fallback: string): string {
  return error instanceof Error && safeErrors.has(error.message) ? error.message : fallback;
}
