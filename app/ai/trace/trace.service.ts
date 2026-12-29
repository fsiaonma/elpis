import { isDeepStrictEqual } from 'node:util';
import { isSummary, summarize } from './summary';
import { Inject, Injectable, Logger, OnModuleDestroy, Optional } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import type { Step } from '../contracts';
import { TRACE_STORE, TraceRun, TraceStore, TraceStoreOptions } from '../store/store.interface';

type Failure = 'store' | 'timeout' | 'shutdown' | 'capacity' | 'size' | 'serialization';
type Execution = 'running' | 'completed' | 'failed' | 'cancelled';
export interface TraceStatus {
  execution: Execution;
  persistence: 'pending' | 'saved' | 'failed';
  reason?: Failure;
}

interface Writer {
  dirty: boolean;
  task?: Promise<void>;
  stop?: () => void;
}

function limits(options: TraceStoreOptions = {}) {
  function value(key: keyof TraceStoreOptions, fallback: number, min: number, max: number) {
    const n = options[key] ?? fallback;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min || n > max) {
      throw new TypeError(`Invalid ai.store.trace.${key}`);
    }
    return n;
  }
  if (options.mode !== undefined && options.mode !== 'full' && options.mode !== 'summary') {
    throw new TypeError('Invalid ai.store.trace.mode');
  }
  return {
    summary: options.mode === 'summary',
    timeoutMs: value('timeoutMs', 5000, 1, 300000),
    shutdownMs: value('shutdownMs', 2000, 1, 300000),
    retries: value('retries', 1, 0, 3),
    maxPending: value('maxPending', 64, 1, 4096),
    maxRetained: value('maxRetained', 32, 0, 1024),
    maxBytes: value('maxBytes', 16 * 1024 * 1024, 1, 256 * 1024 * 1024),
  };
}

@Injectable()
export class TraceService implements OnModuleDestroy {
  private readonly logger = new Logger(TraceService.name);
  private readonly activeRuns = new Map<string, TraceRun>();
  private readonly writes = new Map<string, Writer>();
  private readonly busy = new Set<string>();
  private readonly readers = new Set<AbortController>();
  private readonly states = new Map<string, TraceStatus>();
  private readonly recent = new Set<string>();
  private readonly retained = new Map<string, number>();
  private retainedBytes = 0;
  private readonly config: ReturnType<typeof limits>;
  private closing = false;

  constructor(
    @Inject(TRACE_STORE) private readonly traceStore: TraceStore,
    @Optional() config?: ConfigService,
  ) {
    const options = config?.get('ai.store.trace');
    this.config = limits(options && typeof options === 'object' ? options as TraceStoreOptions : undefined);
  }

  createRun(meta: { agentName: string; input: unknown; owner?: string }): string {
    if (this.closing) throw new Error('Trace service closed');
    const runId = crypto.randomUUID();
    this.activeRuns.set(runId, {
      runId, agentName: meta.agentName, steps: [],
      ...(!this.config.summary ? { input: meta.input, ...(meta.owner ? { owner: meta.owner } : {}) } : {}),
      createdAt: new Date().toISOString(),
    });
    this.states.set(runId, { execution: 'running', persistence: 'pending' });
    return runId;
  }

  addStep(runId: string, step: Step): void {
    const run = this.activeRuns.get(runId);
    if (!run || this.states.get(runId)?.execution !== 'running') return;
    run.steps.push(step);
    // 委派步骤会在运行中继续更新。摘要只提交收尾后的最终快照。
    if (!this.config.summary) this.persist(run);
  }

  finalize(runId: string, output: string, execution: 'completed' | 'cancelled' = 'completed'): void {
    this.end(runId, execution, output);
  }

  close(runId: string): void {
    this.end(runId, 'failed');
  }

  private end(runId: string, execution: Execution, output?: string): void {
    const run = this.activeRuns.get(runId);
    if (!run || this.states.get(runId)?.execution !== 'running') return;
    if (!this.config.summary && output !== undefined) run.output = output;
    this.states.set(runId, { execution, persistence: 'pending' });
    this.persist(run);
  }

  /** 当前进程的写入回执。历史文件、已淘汰的状态均不推断为保存成功。 */
  status(runId: string): TraceStatus | undefined {
    const state = this.states.get(runId);
    return state && { ...state };
  }

  async flush(runId: string): Promise<TraceStatus | undefined> {
    await this.writes.get(runId)?.task;
    return this.status(runId);
  }

  async load(runId: string, signal?: AbortSignal): Promise<TraceRun | null> {
    signal?.throwIfAborted();
    const active = this.activeRuns.get(runId);
    if (active && this.config.summary) return summarize(active, this.states.get(runId)!.execution);
    if (active) return JSON.parse(JSON.stringify(active)) as TraceRun;
    // 最终快照已知失败且已淘汰时，磁盘上可能只有更早的中间文件。
    if (this.states.get(runId)?.persistence === 'failed') return null;
    if (this.closing) throw Error('Trace read shutdown');
    if (this.readers.size >= this.config.maxPending) throw Error('Trace read capacity');
    const controller = new AbortController();
    this.readers.add(controller);
    const cancel = () => controller.abort(Error('Trace read cancelled'));
    signal?.addEventListener('abort', cancel, { once: true });
    // 返回与释放名额分别处理。忽略信号的 Store 在真正结束前仍占用读容量。
    const reading = Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return this.traceStore.load(runId, controller.signal);
    }).finally(() => this.readers.delete(controller));
    const stopped = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true });
    });
    const timer = setTimeout(() => controller.abort(Error('Trace read timeout')), this.config.timeoutMs);
    try {
      const saved = await Promise.race([reading, stopped]);
      if (saved?.runId !== runId) return null;
      return !this.config.summary || isSummary(saved) ? saved : null;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  private persist(run: TraceRun): void {
    const writer = this.writes.get(run.runId);
    if (writer) {
      writer.dirty = true;
      return;
    }
    const current: Writer = { dirty: false };
    this.writes.set(run.runId, current);
    current.task = this.drain(run, current);
  }

  // 每次只提交独立快照。写入过程中如有新步骤，下一轮直接取最新版本。
  private async drain(run: TraceRun, writer: Writer): Promise<void> {
    const { runId } = run;
    let reason: Failure | undefined;
    let snapshot = '';
    let bytes = 0;
    do {
      writer.dirty = false;
      const terminal = this.states.get(runId)?.execution !== 'running';
      try {
        snapshot = JSON.stringify(this.config.summary ? summarize(run, this.states.get(runId)!.execution) : run);
        bytes = Buffer.byteLength(snapshot);
        if (bytes > this.config.maxBytes) {
          reason = 'size';
        } else {
          for (let retry = 0; ; retry++) {
            reason = await this.write(runId, snapshot, writer);
            if (reason !== 'store' || !terminal || retry >= this.config.retries) break;
          }
        }
      } catch {
        reason = 'serialization';
      }
    } while (writer.dirty && reason !== 'shutdown');
    this.writes.delete(runId);
    const state = this.states.get(runId)!;
    if (reason) this.logger.error(`Trace write failed: ${runId} (${reason})`);
    if (state.execution === 'running') {
      this.states.set(runId, reason ? { execution: 'running', persistence: 'failed', reason }
        : { execution: 'running', persistence: 'pending' });
      return;
    }
    this.states.set(runId, reason
      ? { execution: state.execution, persistence: 'failed', reason }
      : { execution: state.execution, persistence: 'saved' });
    this.recent.add(runId);
    this.activeRuns.delete(runId);
    if (!this.config.summary && reason && reason !== 'size' && reason !== 'serialization' && !this.closing) {
      this.activeRuns.set(runId, JSON.parse(snapshot));
      this.retained.set(runId, bytes);
      this.retainedBytes += bytes;
    }
    // 状态和失败内容分开限额。失败内容总量也不超过一份最大快照。
    while (this.retained.size > this.config.maxRetained || this.retainedBytes > this.config.maxBytes) {
      const oldest = this.retained.keys().next().value!;
      this.evict(oldest);
    }
    while (this.recent.size > 1024) {
      const oldest = this.recent.values().next().value!;
      this.recent.delete(oldest);
      this.states.delete(oldest);
      this.evict(oldest);
    }
  }

  private evict(runId: string) {
    this.retainedBytes -= this.retained.get(runId) ?? 0;
    this.retained.delete(runId);
    this.activeRuns.delete(runId);
  }

  private async write(runId: string, snapshot: string, writer: Writer): Promise<Failure | undefined> {
    if (this.busy.has(runId)) return 'timeout';
    if (this.busy.size >= this.config.maxPending) return 'capacity';
    const controller = new AbortController();
    this.busy.add(runId);
    // 适配器可能忽略取消。在它真正结束前不能重用名额或并发写同一运行。
    const saving = Promise.resolve().then(async () => {
      await this.traceStore.save(JSON.parse(snapshot), controller.signal);
      if (this.config.summary) {
        // 不走 load 的活动缓存。用提交前快照比较，防止适配器原地修改对象。
        controller.signal.throwIfAborted();
        const stored = await this.traceStore.load(runId, controller.signal);
        if (!isDeepStrictEqual(stored, JSON.parse(snapshot))) throw Error('Trace summary mismatch');
      }
    })
      .then(() => undefined, () => 'store' as const)
      .finally(() => this.busy.delete(runId));
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<Failure>(resolve => {
      const stop = (reason: Failure) => {
        resolve(reason);
        controller.abort();
      };
      timer = setTimeout(() => stop('timeout'), this.config.timeoutMs);
      writer.stop = () => stop('shutdown');
    });
    try {
      return await Promise.race([saving, deadline]);
    } finally {
      clearTimeout(timer);
      writer.stop = undefined;
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.closing = true;
    for (const reader of this.readers) reader.abort(Error('Trace read shutdown'));
    for (const [id, state] of this.states) {
      if (state.execution === 'running') this.close(id);
    }
    const tasks = Promise.all([...this.writes.values()].map(writer => writer.task));
    const timer = setTimeout(() => {
      for (const writer of this.writes.values()) writer.stop?.();
    }, this.config.shutdownMs);
    try {
      await tasks;
    } finally {
      clearTimeout(timer);
      this.retained.clear();
      this.retainedBytes = 0;
      this.activeRuns.clear();
    }
  }
}
