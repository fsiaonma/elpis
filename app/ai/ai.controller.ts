import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AccessDenied, allowed, publicStep, resolveAccess, scopeKey, type AiHttpAccess } from './access';
import type { RunResult, Step } from './contracts';
import { BaseController } from '../common/base/base.controller';
import { ConfigService } from '../config/config.service';
import { AgentScannerService } from './agent/agent-scanner.service';
import { resolveThreadEnabled } from './agent/internal/load-agent-config';
import { describeAgentGraph } from './runtime/langgraph/agent.graph';
import { LangGraphOrchestratorService } from './runtime/langgraph/langgraph-orchestrator.service';
import { ToolRegistryService } from './tool/tool-registry.service';
import { TraceService } from './trace/trace.service';

interface AgentRunRequestBody {
  agent?: string;
  input?: unknown;
  threadId?: string;
}

function normalizeAgentRunBody(body: AgentRunRequestBody): {
  agent: string;
  input: unknown;
  threadId?: string;
} {
  if (typeof body?.agent !== 'string' || body.agent.trim() === '') {
    throw new HttpException(
      {
        success: false,
        code: 442,
        message: 'request validate fail: agent is required',
      },
      HttpStatus.OK,
    );
  }

  const threadId =
    typeof body.threadId === 'string' && body.threadId.trim() !== ''
      ? body.threadId
      : undefined;

  return {
    agent: body.agent,
    input: body.input ?? {},
    threadId,
  };
}

@Controller('api/ai')
export class AiController extends BaseController {
  constructor(
    private readonly toolRegistryService: ToolRegistryService,
    private readonly agentScannerService: AgentScannerService,
    private readonly langGraphOrchestratorService: LangGraphOrchestratorService,
    private readonly traceService: TraceService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  private async access(req: Request) {
    try {
      return await resolveAccess(this.configService, req);
    } catch {
      throw new HttpException(this.fail('Access denied', 40301), HttpStatus.OK);
    }
  }

  @Get('tool/list')
  async listTools(@Req() req: Request) {
    const access = await this.access(req);
    const names = [];
    for (const name of this.toolRegistryService.listNames()) {
      if (await allowed(access, { type: 'tool-info', name })) names.push({ name });
    }
    return this.success(names);
  }

  @Get('agent/list')
  async listAgents(@Req() req: Request) {
    const access = await this.access(req);
    const names = [];
    for (const { name } of this.agentScannerService.list()) {
      if (await allowed(access, { type: 'agent', agent: name })) names.push({ name });
    }
    return this.success(names);
  }

  @Get('agent/graph')
  agentGraph() {
    return this.success(describeAgentGraph());
  }

  @Get('agent/config')
  agentConfig() {
    return this.success({
      threadEnabled: resolveThreadEnabled(this.configService),
    });
  }

  @Get('trace/:runId')
  async getTrace(@Param('runId') runId: string, @Req() req: Request) {
    const missing = new HttpException(this.fail('trace not found', 40401), HttpStatus.OK);
    try {
      const access = await resolveAccess(this.configService, req);
      if (!await allowed(access, { type: 'trace', runId })) throw missing;
      const trace = this.traceService.status(runId);
      const run = await this.traceService.load(runId);
      if (!run || run.runId !== runId || run.owner !== scopeKey(access.scope)) throw missing;
      return this.success({ runId, steps: run.steps.map(step => publicStep(step as Step)) },
        trace ? { trace } : {});
    } catch {
      // 不区分无权限、缺失、归属不符或存储异常。
      throw missing;
    }
  }

  private failure(error: unknown) {
    if (error instanceof AccessDenied) return this.fail('Access denied', 40301);
    if (error instanceof Error && error.message.startsWith('agent not found:')) {
      return this.fail('agent not found', 40401);
    }
    return this.fail('agent run failed', 50000);
  }

  private async present(access: AiHttpAccess, agent: string, output: string) {
    const answer = await access.present(output, agent);
    if (typeof answer !== 'string') throw Error('Invalid answer');
    return answer;
  }

  private result(run: RunResult, output: string) {
    const { runId, threadId, steps, usage } = run;
    return this.success({ runId, threadId, output, steps: steps.map(publicStep), ...(usage ? { usage } : {}) });
  }

  @Post('agent/run')
  async agentRun(@Body() body: AgentRunRequestBody, @Req() req: Request) {
    const { agent, input, threadId } = normalizeAgentRunBody(body);
    const controller = new AbortController();
    const disconnect = () => controller.abort();
    req.res?.once('close', disconnect);
    try {
      const access = await resolveAccess(this.configService, req);
      if (req.res?.destroyed) return;
      const run = await this.langGraphOrchestratorService.run(agent, input, {
        threadId, access, context: access.context, signal: controller.signal,
      });
      return this.result(run, await this.present(access, agent, run.output));
    } catch (error) {
      throw new HttpException(this.failure(error), HttpStatus.OK);
    } finally {
      req.res?.off('close', disconnect);
    }
  }

  @Post('agent/run/stream')
  async agentRunStream(@Body() body: AgentRunRequestBody, @Res() res: Response, @Req() req: Request) {
    const { agent, input, threadId } = normalizeAgentRunBody(body);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    const controller = new AbortController();
    const disconnect = () => controller.abort();
    res.once('close', disconnect);
    const send = (event: string, data: unknown) => {
      if (!res.destroyed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const access = await resolveAccess(this.configService, req);
      if (res.destroyed) return;
      const options = { threadId, access, context: access.context, signal: controller.signal };
      // 当前协议只发送一条完整回答的 delta。复用同一份已审核回答。
      let answer: { raw: string; output: string } | undefined;
      for await (const item of this.langGraphOrchestratorService.streamRun(agent, input, options)) {
        if (res.destroyed) break;
        if (item.event === 'step') {
          send('step', publicStep(item.data));
        } else if (item.event === 'delta') {
          const raw = item.data.content;
          answer = { raw, output: await this.present(access, agent, raw) };
          send('delta', { content: answer.output });
        } else {
          const output = answer?.raw === item.data.output ? answer.output
            : await this.present(access, agent, item.data.output);
          send('done', this.result(item.data, output));
        }
      }
    } catch (error) {
      send('done', this.failure(error));
    } finally {
      res.off('close', disconnect);
      if (!res.destroyed) res.end();
    }
  }
}
