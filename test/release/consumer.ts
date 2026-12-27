import type {} from '@fsiaonma/elpis/types/express';
import type { Request } from 'express';
import type { INestApplicationContext } from '@nestjs/common';
import {
  jobStart, queryCapability, type CapabilityDefinition, type JobDefinition, type MemoryStore, type ThreadCheckpoint,
} from '@fsiaonma/elpis';
import {
  LangGraphOrchestratorService, createFeedbackCandidates, confirmedFeedbackCases,
  runAssertions, runInSandbox, type SandboxAdapter, type SandboxOptions,
} from '@fsiaonma/elpis/nest';

declare const request: Request;
const project: string | undefined = request.projKey;

const declarations: readonly CapabilityDefinition[] = [{
  id: 'stock.read', purpose: 'Read stock', contract: 'Stock', implementation: 'StockService.read',
  skills: ['read-stock'],
}];
queryCapability('stock.read', declarations);
declare const app: INestApplicationContext;
queryCapability('stock.read', declarations, app);

const job: JobDefinition = {
  name: 'check',
  async run({ get, signal }) {
    queryCapability('stock.read', declarations, { get });
    const agent = get(LangGraphOrchestratorService);
    const result = await agent.run('demo', 'hello', 'legacy-thread');
    const events = agent.streamRun('demo', 'next', { threadId: result.threadId, signal });
    return { events, check: runAssertions(result, { stepsContain: ['read'], stepsSucceeded: ['read'] }) };
  },
};
jobStart(job.name);

declare const store: MemoryStore;
declare const checkpoint: ThreadCheckpoint;
store.save(checkpoint);
const candidates = createFeedbackCandidates({ runId: 'id', agentName: 'demo', steps: [] }, [], () => null);
confirmedFeedbackCases(candidates);
declare const adapter: SandboxAdapter;
declare const options: SandboxOptions;
runInSandbox(adapter, options);
