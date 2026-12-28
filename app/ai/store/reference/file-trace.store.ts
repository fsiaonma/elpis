import fs from 'fs';
import path from 'path';
import { TraceRun, TraceStore } from '../store.interface';

export class FileTraceStore implements TraceStore {
  private sequence = 0;

  constructor(private readonly rootDir: string) {
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  async save(run: TraceRun, signal?: AbortSignal): Promise<void> {
    const filePath = this.resolvePath(run.runId);
    // 先写临时文件再改名：读取方不会读到写了一半的文件。
    const temporary = `${filePath}.${process.pid}.${(this.sequence += 1)}.tmp`;
    try {
      await fs.promises.writeFile(temporary, JSON.stringify(run, null, 2), { encoding: 'utf-8', signal });
      signal?.throwIfAborted();
      await fs.promises.rename(temporary, filePath);
    } catch (error) {
      await fs.promises.rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async load(runId: string, signal?: AbortSignal): Promise<TraceRun | null> {
    const filePath = this.resolvePath(runId);

    try {
      const raw = await fs.promises.readFile(filePath, { encoding: 'utf-8', signal });
      return JSON.parse(raw) as TraceRun;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  private resolvePath(runId: string): string {
    const safeRunId = runId.replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(this.rootDir, `${safeRunId}.json`);
  }
}
