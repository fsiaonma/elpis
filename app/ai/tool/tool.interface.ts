import { ModuleRef } from '@nestjs/core';
import { ToolResultOptions } from '../contracts';

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute(input: unknown): Promise<unknown>;
  source?: 'builtin' | 'mcp';
  /** 结果回填给模型前的处理方式，不配置时沿用默认压缩规则。 */
  result?: ToolResultOptions;
}

export type BuiltinToolFactory = (deps: {
  moduleRef: ModuleRef;
}) => ToolDefinition;

export type ToolListItem = Pick<
  ToolDefinition,
  'name' | 'description' | 'inputSchema' | 'source'
>;
