import { Inject, Injectable, Logger } from '@nestjs/common';
import { Step } from '../contracts';
import { TRACE_STORE, TraceRun, TraceStore } from '../store/store.interface';

@Injectable()
export class TraceService {
  private readonly logger = new Logger(TraceService.name);
  private readonly activeRuns = new Map<string, TraceRun>();
  private readonly writes = new Map<string, { dirty: boolean; ended: boolean }>();

  constructor(@Inject(TRACE_STORE) private readonly traceStore: TraceStore) {}

  createRun(meta: { agentName: string; input: unknown }): string {
    const runId = crypto.randomUUID();
    const run: TraceRun = {
      runId,
      agentName: meta.agentName,
      input: meta.input,
      steps: [],
      createdAt: new Date().toISOString(),
    };

    this.activeRuns.set(runId, run);
    return runId;
  }

  addStep(runId: string, step: Step): void {
    const run = this.activeRuns.get(runId);
    if (!run) {
      return;
    }

    run.steps.push(step);
    this.persist(run);
  }

  finalize(runId: string, output: string): void {
    const run = this.activeRuns.get(runId);
    if (!run) {
      return;
    }

    run.output = output;
    this.persist(run, true);
  }

  /** 运行不会再有新步骤（例如出错中止）：写完后不再占用内存，不改动记录内容。 */
  close(runId: string): void {
    const run = this.activeRuns.get(runId);
    if (!run) {
      return;
    }

    this.persist(run, true);
  }

  async load(runId: string): Promise<TraceRun | null> {
    const active = this.activeRuns.get(runId);
    if (active) {
      return active;
    }

    return this.traceStore.load(runId);
  }

  /**
   * 同一次运行的写入排队进行：上一次没写完时只记下「还要再写」，写完后用最新内容补写一次。
   * 并行的多个步骤因此不会同时写同一个文件，也不会每一步都各写一遍。
   * ended 为 true 时，最后一次写入完成后把该运行从内存移除，之后从存储读取。
   */
  private persist(run: TraceRun, ended = false): void {
    const { runId } = run;
    const state = this.writes.get(runId);
    if (state) {
      state.dirty = true;
      state.ended = state.ended || ended;
      return;
    }

    const current = { dirty: false, ended };
    this.writes.set(runId, current);
    void (async () => {
      let saved = false;
      do {
        current.dirty = false;
        try {
          await this.traceStore.save(run);
          saved = true;
        } catch (error) {
          saved = false;
          this.logger.error(
            `Failed to save trace ${runId}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      } while (current.dirty);
      this.writes.delete(runId);
      // 没写成功就留在内存里，至少本进程内还能查到。
      if (current.ended && saved) {
        this.activeRuns.delete(runId);
      }
    })();
  }
}
