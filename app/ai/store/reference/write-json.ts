import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

// 临时文件与目标在同一目录，写完再替换。不同 Store 实例也不复用临时文件名。
export async function writeJson(file: string, value: unknown, signal?: AbortSignal): Promise<void> {
  const data = JSON.stringify(value, null, 2);
  const temporary = path.join(path.dirname(file), `.elpis-${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temporary, data, { encoding: 'utf-8', signal, flag: 'wx' });
    signal?.throwIfAborted();
    await fs.rename(temporary, file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
      await fs.rm(temporary, { force: true }).catch(() => undefined);
    }
    throw error;
  }
}
