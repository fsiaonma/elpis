import { Inject, Injectable } from '@nestjs/common';
import { MEMORY_STORE, MemoryStore, ThreadCheckpoint } from '../store/store.interface';

@Injectable()
export class CheckpointService {
  constructor(@Inject(MEMORY_STORE) private readonly memoryStore: MemoryStore) {}

  async load(threadId: string): Promise<ThreadCheckpoint | null> {
    const checkpoint = await this.memoryStore.load(threadId);
    if (checkpoint && checkpoint.threadId !== threadId) {
      throw new Error('MemoryStore returned a checkpoint with a mismatched threadId');
    }
    return checkpoint;
  }

  async save(checkpoint: ThreadCheckpoint): Promise<void> {
    await this.memoryStore.save(checkpoint);
  }
}
