import { scanCapabilityRun } from '../ai/trace/capability';
import { allowed, scopeKey, type RunAccess } from '../ai/access';
import type { TraceService } from '../ai/trace/trace.service';

interface RequestKey {
  app: string;
  requestId: string;
  channel: 'http' | 'job';
}
export interface DeliveryRecord extends RequestKey {
  owner: string;
  revision: string;
  entry: string; // application-approved route template or job name
  ms: number;
  outcome: 'ok' | 'forbidden' | 'failed';
  reads: number;
  writes: number;
  notifications: number;
  runId?: string;
}
interface DispatchBinding { id: string; implementation: string; skill: string; delegate?: string }
export interface DeliverySource extends RequestKey {
  subject: string;
  expectedRevision: string;
  /** Extra calls and failed retries require an explicit application policy. */
  ai?: DispatchBinding & { retries?: number; additional?: readonly DispatchBinding[] };
  traces?: Pick<TraceService, 'flush' | 'load'>;
  /** Resolve afresh from ai.access for HTTP, never from request arguments. */
  access?: RunAccess;
  /** Server-owned run association for ownerless summaries and local Jobs. */
  authorizeTrace?(runId: string, request: RequestKey, subject: string): boolean | Promise<boolean>;
  history?: boolean;
  authorize(key: RequestKey, subject: string): boolean | Promise<boolean>;
  fetch(key: RequestKey): DeliveryRecord | null | Promise<DeliveryRecord | null>;
}

/** Server only. Bind subject and both callbacks to the application's trusted request context. */
export async function readDeliveryRun(source: DeliverySource) {
  const { app, requestId, channel, subject, expectedRevision, ai, traces } = source;
  const key = {app, requestId, channel};
  const denied = {state:'denied'} as const;
  const unknown = {state:'unknown'} as const;
  const version = {state:'version'} as const;
  try {
    if (![app,requestId,subject,expectedRevision].every(v => typeof v === 'string' && v.trim())
      || !['http','job'].includes(channel) || await source.authorize({...key}, subject) !== true) return denied;
    const row = await source.fetch({...key});
    if (!row) return unknown;
    if (row.owner !== subject || row.app !== app || row.channel !== channel || row.requestId !== requestId) return denied;
    if (row.revision !== expectedRevision) return version;
    const { entry, ms, outcome, reads, writes, notifications, runId } = row;
    if (!entry?.trim() || !Number.isFinite(ms) || ms < 0 || !['ok','failed','forbidden'].includes(outcome)
      || ![reads,writes,notifications].every(n => Number.isSafeInteger(n) && n >= 0)) return unknown;
    const summary = {state:'observed' as const,...key,entry,ms,outcome,reads,writes,notifications,revision:expectedRevision};
    if (!ai) return runId === undefined ? summary : unknown;
    if (!traces || !runId?.trim()) return unknown;
    const {access, authorizeTrace} = source;
    if (channel === 'http' && !access) return denied;
    if (access && !await allowed(access, {type:'trace',runId})) return denied;
    const owner = access ? scopeKey(access.scope) : undefined;
    if (authorizeTrace && await authorizeTrace(runId, {...key}, subject) !== true) return denied;
    if (!owner && !authorizeTrace) return denied;
    const status = await traces.flush(runId);
    if (!status && source.history !== true) return unknown;
    if (status && (status.persistence !== 'saved' || !['completed','failed','cancelled'].includes(status.execution))) return unknown;
    const trace = await traces.load(runId);
    if (!trace || trace.runId !== runId || !Array.isArray(trace.steps)) return unknown;
    if (trace.owner === undefined ? !authorizeTrace : trace.owner !== owner) return denied;
    if (trace.summary && status && trace.summary.execution !== status.execution) return unknown;
    const { attempts, complete } = scanCapabilityRun(trace);
    if (!complete) return unknown;
    // The binding can be wrong while the authorized request metadata is still valid.
    const mismatch = <T extends 'wrong-capability' | 'not-dispatched' | 'wrong-skill'>(state: T) =>
      ({state, run:{...summary,runId}});
    const target = attempts.filter(a => a.id === ai.id);
    if (!target.length) {
      if (!status || attempts.length > 1) return unknown;
      return mismatch(attempts.length ? 'wrong-capability' : 'not-dispatched');
    }
    const belongs = (call: typeof attempts[number], binding: DispatchBinding) => binding.delegate
      ? call.path.length === 2 && call.agentName === binding.delegate : call.runId === runId;
    const extras = [...ai.additional ?? []];
    for (const call of attempts) {
      if (call.id === ai.id) continue;
      const index = extras.findIndex(b => b.id === call.id && b.skill === call.skill &&
        b.implementation === call.implementation && call.revision === expectedRevision && belongs(call,b));
      if (index < 0) return mismatch('wrong-capability');
      extras.splice(index,1);
    }
    const step = target[target.length - 1];
    if (target.some(a => a.revision !== expectedRevision || a.implementation !== ai.implementation)) return version;
    if (target.some(a => a.skill !== ai.skill)) return mismatch('wrong-skill');
    const retries = ai.retries ?? 0;
    if (!Number.isSafeInteger(retries) || target.length > retries + 1 ||
      target.some(a => !belongs(a,ai) || a.runId !== step.runId) ||
      target.slice(0,-1).some(a => a.status !== 'failed')) return unknown;
    // A previous process may have left only an intermediate snapshot.
    if (!status) return {state:'historical' as const,source:'trace' as const,runId,dispatch:step.status};
    return {...summary,runId,dispatch:step.status,execution:status.execution};
  } catch {
    return unknown;
  }
}
