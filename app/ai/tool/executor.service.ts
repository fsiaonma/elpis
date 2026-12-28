import { Injectable } from '@nestjs/common';
import { safeExecutionError } from '../access';
import { delegationContext } from '../runtime/delegation/delegation.context';
import { ExecuteError, ExecuteResult, PlanAction } from '../contracts';
import { GuardrailService } from '../guardrail/guardrail.service';
import { SkillScannerService } from '../skill/skill-scanner.service';
import { SkillContext } from '../skill/skill.interface';
import { captureSkillCapability } from '../skill/capability';
import { ToolRegistryService } from './tool-registry.service';

export interface ExecutorContext {
  skillNames: Set<string>;
  toolNames: Set<string>;
  /** 传给 Skill 的运行上下文，不传时为空对象。 */
  skillContext?: SkillContext;
  /** 旧配置会把无法解析的参数回退为 {}，校验时需要区分这个情况。 */
  invalidArgumentJson?: boolean;
}

@Injectable()
export class ExecutorService {
  constructor(
    private readonly skillScannerService: SkillScannerService,
    private readonly toolRegistryService: ToolRegistryService,
    private readonly guardrailService?: GuardrailService,
  ) {}

  async execute(
    action: PlanAction,
    context: ExecutorContext,
  ): Promise<ExecuteResult> {
    if (action.type === 'final') {
      return {
        success: true,
        result: action.output ?? '',
      };
    }

    const name = action.name;
    if (!name) {
      return {
        success: false,
        error: {
          code: 'INVALID_ACTION',
          message: 'action name is required',
        },
      };
    }

    if (context.skillNames.has(name)) {
      return this.executeSkill(name, action.args ?? {}, context);
    }

    if (context.toolNames.has(name)) {
      return this.executeTool(name, action.args ?? {}, context);
    }

    if (delegationContext.getStore()?.access) {
      return { success: false, error: { code: 'GUARDRAIL_BLOCKED', message: 'Access denied' } };
    }
    return {
      success: false,
      error: {
        code: 'UNKNOWN_ACTION',
        message: `unknown skill or tool: ${name}`,
      },
    };
  }

  private rejectInvalidArguments(
    schema: Record<string, unknown>,
    args: unknown,
    context: ExecutorContext,
  ): ExecuteResult | undefined {
    const check = this.guardrailService?.checkArguments(schema, args, context.invalidArgumentJson);
    if (check && !check.safe) {
      return {
        success: false,
        error: { code: 'GUARDRAIL_BLOCKED', message: check.reason ?? 'Invalid arguments' },
      };
    }
  }

  private async executeSkill(
    name: string,
    args: unknown,
    context: ExecutorContext,
  ): Promise<ExecuteResult> {
    const skill = this.skillScannerService.get(name);
    if (!skill) {
      return {
        success: false,
        error: {
          code: 'SKILL_NOT_FOUND',
          message: `skill not found: ${name}`,
        },
      };
    }

    const blocked = this.rejectInvalidArguments(skill.inputSchema, args, context);
    if (blocked) return blocked;

    const capability = captureSkillCapability(skill, name);
    try {
      const result = await skill.execute(args, { ...context.skillContext });
      return {
        success: true,
        result,
        ...(capability ? { capability } : {}),
        ...(skill.result ? { resultOptions: skill.result } : {}),
      };
    } catch (error) {
      return {
        success: false,
        ...(capability ? { capability } : {}),
        error: {
          code: 'SKILL_ERROR',
          message: delegationContext.getStore()?.access
            ? safeExecutionError(error, 'skill execution failed')
            : error instanceof Error ? error.message : 'skill execution failed',
        },
      };
    }
  }

  private async executeTool(
    name: string,
    args: unknown,
    context: ExecutorContext,
  ): Promise<ExecuteResult> {
    const tool = this.toolRegistryService.get(name);
    if (!tool) {
      return {
        success: false,
        error: {
          code: 'TOOL_NOT_FOUND',
          message: `tool not found: ${name}`,
        },
      };
    }

    const blocked = this.rejectInvalidArguments(tool.inputSchema, args, context);
    if (blocked) return blocked;

    try {
      const result = await tool.execute(args);
      // 内置委派在启动子运行前还会检查输入。与参数校验拒绝共用执行节点的记录和回填。
      if (name === 'invoke_agent' && tool.source === 'builtin') {
        const delegation = result as { ok?: boolean; error?: ExecuteError } | null;
        if (delegation?.ok === false && delegation.error?.code === 'GUARDRAIL_BLOCKED') {
          return { success: false, error: delegation.error, source: tool.source };
        }
      }
      return {
        success: true,
        result: this.formatToolResult(result),
        source: tool.source,
        ...(tool.result ? { resultOptions: tool.result } : {}),
      };
    } catch (error) {
      return {
        success: false,
        source: tool.source,
        error: {
          code: 'TOOL_ERROR',
          message: delegationContext.getStore()?.access
            ? safeExecutionError(error, 'tool execution failed')
            : error instanceof Error ? error.message : 'tool execution failed',
        },
      };
    }
  }

  private formatToolResult(result: unknown): unknown {
    if (!result || typeof result !== 'object' || !Array.isArray((result as { hits?: unknown }).hits)) {
      return result;
    }

    const hits = (result as {
      hits: Array<{ docId: string; text: string; score: number; id?: string; meta?: unknown }>;
    }).hits;

    return {
      hits,
      summary: hits.map((hit) => ({
        docId: hit.docId,
        score: hit.score,
        excerpt: hit.text.slice(0, 160),
      })),
    };
  }
}
