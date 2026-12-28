import { Injectable, OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { RegistrationSources } from '../registration';
import { builtinTools } from './builtin';
import { ToolDefinition, ToolListItem } from './tool.interface';

@Injectable()
export class ToolRegistryService implements OnModuleInit {
  private readonly tools = new Map<string, ToolDefinition>();

  private readonly origins = new RegistrationSources('tool');
  private applicationIndex = 0;

  constructor(private readonly moduleRef: ModuleRef) {}

  onModuleInit(): void {
    for (const [index, factory] of builtinTools.entries()) {
      this.put(factory({ moduleRef: this.moduleRef }), `builtin[${index}]`);
    }

    console.log('[ToolRegistry] registered tools:', this.listNames());
  }

  register(tool: ToolDefinition): void {
    // 包装器可继承原工具的 source。依据本次注册位置判断来源。
    this.put(tool, `application[${this.applicationIndex++}]`);
  }

  registerMcp(tool: ToolDefinition, serverIndex: number, toolIndex: number): void {
    if (!Number.isSafeInteger(serverIndex) || !Number.isSafeInteger(toolIndex)) throw new TypeError('Invalid MCP index');
    this.put(tool, `mcp[${serverIndex}].tools[${toolIndex}]`);
  }

  private put(tool: ToolDefinition, source: string): void {
    this.origins.record(tool.name, source);
    this.tools.set(tool.name, tool);
  }

  conflict(name: string) {
    return this.origins.conflict(name);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolListItem[] {
    return [...this.tools.values()].map(({ name, description, inputSchema, source }) => ({
      name,
      description,
      inputSchema,
      source,
    }));
  }

  listNames(): string[] {
    return [...this.tools.keys()];
  }
}
