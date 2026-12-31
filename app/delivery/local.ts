import { constants, closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { scopeKey } from '../ai/access';
import type { TraceRun } from '../ai/store/store.interface';
import { isSummary, summarize } from '../ai/trace/summary';
import type { DeliveryRecord, DeliverySource } from './run';
import type { IncidentScope } from './inspect';

/** Trusted local app directory only. Never accept paths, caller or projection from request arguments. */
export interface LocalInspection {
  mode: 'record' | 'inspect';
  directory: string;
  /** Application restriction, checked before resolving the scope or opening a local service. */
  connection?: 'forbidden';
  /** Explicitly approved, non-sensitive projection only. Raw answers are never copied by default. */
  answer?: { project: (runId:string) => string | number | undefined; expected: string | number };
}

function location(s: DeliverySource, local: LocalInspection) {
  const key = scopeKey(s.app,s.channel,s.subject,s.access?.scope ?? '',s.requestId);
  if (local.mode === 'record') mkdirSync(local.directory,{recursive:true,mode:0o700});
  if (!lstatSync(local.directory).isDirectory()) throw Error();
  return join(local.directory,key+'.json');
}

// Observe the same authorized reads, never a second fetch or a reconstructed Trace.
export function capture(scope: IncidentScope, local: LocalInspection) {
  const {source} = scope;
  const {traces} = source;
  let record: DeliveryRecord | null = null;
  let status: Awaited<ReturnType<NonNullable<typeof traces>['flush']>>;
  let trace: TraceRun | null = null;
  const live: DeliverySource = {...source,
    fetch: async key => record = await source.fetch(key),
    traces: traces && {
      flush: async id => status = await traces.flush(id),
      load: async id => trace = await traces.load(id),
    },
  };
  function save() {
    if (!record) return;
    const {app,requestId,channel,revision,entry,ms,outcome,reads,writes,notifications,runId} = record;
    if (runId && (!trace || trace.runId !== runId || status?.persistence !== 'saved')) return;
    const row = {app,requestId,channel,revision,entry,ms,outcome,reads,writes,notifications,runId};
    const summary = trace && status ? summarize(trace,status.execution) : undefined;
    const answer = runId && local.answer?.project(runId);
    if (answer !== undefined && typeof answer !== 'string' && !Number.isFinite(answer)) throw Error();
    const data = JSON.stringify({row,summary,receipt:status,owner:trace?.owner,answer});
    if (Buffer.byteLength(data)>65536) throw Error();
    writeFileSync(location(source,local),data,{flag:'wx',mode:0o600});
  }
  return {live, save};
}

export function historical(scope: IncidentScope, local: LocalInspection): IncidentScope {
  const {source} = scope;
  // readDeliveryRun calls fetch only after current request authorization, and load only
  // after fresh run authorization. The receipt belongs to the original process.
  let stored: {row: DeliveryRecord; summary?: TraceRun; receipt?: Awaited<ReturnType<NonNullable<DeliverySource['traces']>['flush']>>; owner?: string; answer?: string | number};
  return {...scope, source:{...source,
    fetch: () => {
      const file = openSync(location(source,local),constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const stat = fstatSync(file);
        if (!stat.isFile() || stat.size>65536) return null;
        stored = JSON.parse(readFileSync(file,'utf8'));
        if (!stored?.row || typeof stored.row !== "object") return null;
        return {...stored.row,owner:source.subject};
      } finally { closeSync(file); }
    },
    traces:{
      flush: async id => {
        const trace = stored.summary;
        if (!trace || trace.runId!==id || !isSummary(trace) || trace.summary?.execution==='running') return undefined;
        return stored.receipt;
      },
      load: async id => stored.summary?.runId===id ? {...stored.summary,owner:stored.owner} : null,
    }},
    answer: local.answer ? async () => ({actual:stored.answer,expected:local.answer!.expected}) : scope.answer,
  };
}
