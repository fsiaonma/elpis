import type { CheckpointService } from '../checkpoint.service';
import type { ThreadCheckpoint } from '../../store/store.interface';

interface ThreadState {
  active: number;
  revision: number;
  tail: Promise<void>;
}

export class ThreadTurns {
  private readonly threads = new Map<string, ThreadState>();

  /** 同一上下文、同一线程只串行读写存储，不在规划或执行 Skill 时占用队列。 */
  open(threadId: string, checkpoints: Pick<CheckpointService, 'load' | 'save'>) {
    const state = this.threads.get(threadId) ?? { active: 0, revision: 0, tail: Promise.resolve() };
    state.active++;
    this.threads.set(threadId, state);
    let revision: number;
    let checkpoint: ThreadCheckpoint | null;

    function enqueue<T>(operation: () => Promise<T>): Promise<T> {
      const task = state.tail.then(operation);
      // 当前调用方接收原始错误，后续操作仍能继续。
      state.tail = task.then(() => undefined, () => undefined);
      return task;
    }

    return {
      load: () => enqueue(async () => {
        checkpoint = await checkpoints.load(threadId);
        revision = state.revision;
        return checkpoint;
      }),
      commit: (append: (base: ThreadCheckpoint | null) => ThreadCheckpoint) => enqueue(async () => {
        // 本轮规划期间已有其他轮次提交，基于最新消息追加，避免旧快照覆盖新回答。
        const base = revision === state.revision ? checkpoint : await checkpoints.load(threadId);
        await checkpoints.save(append(base));
        state.revision++;
      }),
      release: () => {
        state.active--;
        if (state.active === 0) this.threads.delete(threadId);
      },
    };
  }
}
