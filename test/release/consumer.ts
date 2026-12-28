import type {} from '@fsiaonma/elpis/types/express';
import { bindCapability as bindCore, loadCapabilityDefinition as loadCore, type CapabilityDefinition as CoreDefinition } from '@fsiaonma/elpis/core';
import type { Request } from 'express';
import type { INestApplicationContext } from '@nestjs/common';
import {
  DatabaseProvider as RootDatabase, serverStart, type BootstrapOptions, jobStart, queryCapability, bindCapability, type CapabilityDefinition, type JobDefinition, type MemoryStore, type ThreadCheckpoint,
} from '@fsiaonma/elpis';
import {
  DatabaseProvider, LangGraphOrchestratorService, createFeedbackCandidates, confirmedFeedbackCases, ProjectService, CapabilityError,
  loadCapabilityDefinition, queryCapabilityImpact, createCapabilitySnapshot, type CapabilityEvidence, type CapabilityImpact, type CapabilityBindingVerification, type CapabilityBindingOptions, type RegistrationConflict,
  generateCapabilitySnapshot, type CapabilityAnalysis,
  runAssertions, runInSandbox, type SandboxAdapter, type SandboxOptions,
  createSandbox, type SandboxTask, type SandboxResult, type SandboxReceipt, type SandboxDockerOptions,
  observeCapabilityRun, capabilityReviewId, compareCapabilityRuns,
  TraceService, type TraceStore, type TraceStoreOptions, type TraceStatus, type AiAccessResolver,
  type CapabilityReview, type CapabilityExecution, type SkillDefinition, type TraceRun, ToolRegistryService, type ToolDefinition,
} from '@fsiaonma/elpis/nest';

const traditional: BootstrapOptions = { name: 'legacy', aiRuntime: false };
serverStart(traditional);
serverStart({ custom: true, aiRuntime: true });
declare const legacy: Record<string, unknown>;
serverStart(legacy);
jobStart('demo', { bootstrap: traditional });
// @ts-expect-error The runtime option is a boolean.
serverStart({ aiRuntime: 'false' });
// @ts-expect-error Jobs follow the same bootstrap contract.
jobStart('demo', { bootstrap: { aiRuntime: 0 } });

declare const request: Request;
const bindLegacy: typeof bindCapability = bindCore;
const coreDefinition: CoreDefinition = loadCore('stock.read');
const project: string | undefined = request.projKey;

const declarations: readonly CapabilityDefinition[] = [{
  id: 'stock.read', purpose: 'Read stock', contract: 'Stock', implementation: 'StockService.read',
  skills: ['read-stock'],
}];
queryCapability('stock.read', declarations);
const fromManifest: CapabilityDefinition = loadCapabilityDefinition('stock.read');
const evidence: string | undefined = queryCapability('stock.read', [fromManifest]).evidence;
declare const app: INestApplicationContext;
const resolveAccess: AiAccessResolver = async req => req === request ? {
  scope: 'unit-scope',
  authorize: action => action.type === 'run' && action.agent === 'stock',
  present: output => output === 'ok' ? output : 'unknown',
} : null;
class ExistingTraceStore implements TraceStore {
  async save(row: TraceRun) {}
  async load(id: string) { return null; }
}
const traceOptions: TraceStoreOptions = { use: ExistingTraceStore, timeoutMs: 500 };
const persistence: Promise<TraceStatus | undefined> = app.get(TraceService).flush('run');
declare const tools: ToolDefinition[];
const registry = app.get(ToolRegistryService);
tools.forEach(registry.register.bind(registry));
const reviewed: CapabilityEvidence = { imports: [], knowledge: [] };
const analysis: CapabilityAnalysis = { sources: ['src'], knowledge: [
  { category: 'business_rule', title: 'Stock policy', quote: 'show public stock' },
] };
generateCapabilitySnapshot([{ ...fromManifest, analysis }]).items.map(row => row.snapshot);
createCapabilitySnapshot(declarations[0], reviewed, () => Buffer.from('source'));
const impact: CapabilityImpact = queryCapabilityImpact('stock.read', declarations, app);
if (impact.impact.state === 'matched') impact.impact.imports.map(edge => edge.from);
const strictImpact = queryCapabilityImpact('stock.read', [{ ...fromManifest, analysis }], app, { strict: true });
const scanned: number | undefined = strictImpact.coverage.scan?.files;
queryCapabilityImpact('stock.read', declarations, app, { expectedRevision: 'v1', strict: true });
generateCapabilitySnapshot([{ ...fromManifest, analysis: { sources: ['src'], knowledge: [
  { category: 'business_rule', title: 'Reviewed heading' }
] } }]);
// @ts-expect-error Require a boolean to opt into a source scan.
queryCapabilityImpact('stock.read', declarations, app, { strict: 'true' });
queryCapability('stock.read', declarations, app);
const bindingOptions: CapabilityBindingOptions = { expectedRevision: 'v1' };
const live: CapabilityBindingVerification | undefined = queryCapability('stock.read', declarations, app, bindingOptions).bindings[0].verification;
if (live?.state === 'conflict') {
  const diagnostic: RegistrationConflict = live.conflicts[0];
}
queryCapabilityImpact('stock.read', declarations, app, bindingOptions).view.bindings.map(item => item.verification?.state);
const projects: ProjectService = app.get(ProjectService);
const stock = bindCapability(declarations[0], {
  parse: input => String(input),
  authorize: (sku, userId: string) => !!userId && !!sku,
  execute: sku => ({ sku, count: 42 }),
  present: row => row.count,
});
const count: Promise<number> = stock.invoke('sku', 'user');
// @ts-expect-error A caller must be supplied separately from user input.
stock.invoke('sku');
new CapabilityError('CAPABILITY_FORBIDDEN');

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
const binding: SkillDefinition['capability'] = { definition: fromManifest, revision: 'v2' };
declare const before: TraceRun, after: TraceRun;
const attempts = observeCapabilityRun(before, binding.definition.id).attempts;
const rule = { capabilityId: fromManifest.id, skill: 'read-stock', expectedResult: { count: 42 } };
const reviewId: string = capabilityReviewId(candidates[0], rule);
declare const reviews: CapabilityReview[];
const comparison = compareCapabilityRuns({ candidate: candidates[0], reviews, rule, before, after });
if (comparison.outcome === 'fixed') {
  comparison.after.attempt.revision;
  const legacyVerdict: 'execution-failed' | 'result-mismatch' | 'answer-mismatch' | 'passed' = comparison.after.verdict;
}
declare const executions: readonly CapabilityExecution[];
const business = { target: 'A1', scope: 'member-north', answer: 'A1 库存 42' };
const strict = compareCapabilityRuns({ candidate: candidates[0], reviews, rule: { ...rule, business }, executions, before, after });
if (strict.outcome === 'regression') {
  const checks: boolean[] = [strict.after.targetMatches, strict.after.scopeMatches];
}
// @ts-expect-error A strict business expectation must include the reviewed scope.
capabilityReviewId(candidates[0], { ...rule, business: { target: 'A1', answer: '42' } });
declare const adapter: SandboxAdapter;
declare const options: SandboxOptions;
runInSandbox(adapter, options);
declare const sandboxTask: SandboxTask<{ id: string }>;
const docker: SandboxDockerOptions = { socketPath: '/var/run/docker.sock' };
const sandbox = createSandbox([sandboxTask], docker);
const invocation = { operation: 'check', inputRef: 'id' };
const pending: Promise<SandboxResult> = sandbox.run(invocation, { id: 'member' });
pending.then(result => {
  const receipt: SandboxReceipt = result.receipt;
  if (result.ok) return result.output;
  // @ts-expect-error Failed executions never deliver partial output.
  result.output;
  return receipt.code;
});
// @ts-expect-error The authenticated caller must be supplied separately.
sandbox.run(invocation);
// @ts-expect-error Callers cannot supply executable commands.
sandbox.run({ ...invocation, command: ['/bin/sh'] }, { id: 'member' });

declare const database: DatabaseProvider;
const shared: RootDatabase = database;
// @ts-expect-error A deployment can omit its database.
database.db('stock');
interface StockRow { id: number; sku: string; available: number }
async function reserve(provider: RootDatabase) {
  const db = provider.db;
  if (!db) return;
  return db.transaction(async trx => {
    const row = await trx<StockRow>('stock').where({ id: 1 }).first();
    if (!row) return;
    const sku: string = row.sku;
    // @ts-expect-error Typed results must not lose their property types.
    const invalid: string = row.available;
    await trx<StockRow>('stock').where({ id: row.id }).update({ available: row.available - 1 });
    return sku;
  });
}

function stockQueries(db: NonNullable<DatabaseProvider['db']>) {
  // A filter must state the forms it uses. The query builder cannot accept arbitrary arguments.
  const current = db<StockRow>('stock').select('*');
  // @ts-expect-error Knex only accepts specific where overloads.
  const unsafeFilter: { andWhere: (...args: unknown[]) => unknown } = current;
  const filter = <T extends {
    andWhere: {
      (column: string, value: string): T;
      (column: string, operator: 'like', value: string): T;
    };
  }>(q: T) => q.andWhere('tenant', 'north').andWhere('sku', 'like', 'A%');
  const restrict = (q: { where: (column: string, operator: 'like', value: string) => unknown }) => {
    q.where('sku', 'like', 'A%');
  };
  filter(current).orderBy('id').modify(restrict);
  filter(db('stock').count<{ count: number | string }>('id as count')).first();
}
