import { observeCapabilityRun } from '../ai/trace/capability';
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
export interface DeliverySource extends RequestKey {
  subject: string;
  expectedRevision: string;
  ai?: { id: string; implementation: string; skill: string };
  traces?: Pick<TraceService, 'flush' | 'load'>;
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
    const status = await traces.flush(runId);
    if (status?.persistence !== 'saved' || !['completed','failed','cancelled'].includes(status.execution)) return unknown;
    const trace = await traces.load(runId);
    if (!trace || trace.runId !== runId || (trace.owner !== undefined && trace.owner !== subject)
      || !Array.isArray(trace.steps)) return unknown;
    const { attempts } = observeCapabilityRun(trace, ai.id);
    if (!attempts.length) return trace.steps.length ? unknown : {state:'not-dispatched'} as const;
    if (attempts.length !== 1 || attempts[0].runId !== runId) return unknown;
    const [step] = attempts;
    if (step.revision !== expectedRevision || step.implementation !== ai.implementation) return version;
    if (step.skill !== ai.skill) return {state:'wrong-skill'} as const;
    return {...summary,runId,dispatch:step.status,execution:status.execution};
  } catch {
    return unknown;
  }
}
