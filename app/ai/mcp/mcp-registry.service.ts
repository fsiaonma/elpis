import { Injectable } from '@nestjs/common';
import { ToolRegistryService } from '../tool/tool-registry.service';
import { LoadedMcpServer } from './mcp.loader';

@Injectable()
export class McpRegistryService {
  registerAll(toolRegistry: ToolRegistryService, loaded: LoadedMcpServer[]): void {
    for (const [serverIndex, entry] of loaded.entries()) {
      const toolNames: string[] = [];

      for (const [toolIndex, tool] of entry.tools.entries()) {
        if (tool.source !== 'mcp') {
          throw new Error(
            `MCP tool "${tool.name}" must have source "mcp", got "${tool.source ?? 'undefined'}"`,
          );
        }

        toolRegistry.registerMcp(tool, serverIndex, toolIndex);
        toolNames.push(tool.name);
      }

      console.log(
        `[McpRegistry] server "${entry.serverName}" registered tools:`,
        toolNames,
      );
    }
  }
}
