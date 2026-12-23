import fs from 'node:fs';
import path from 'node:path';

export async function withSessionLock(session, fn) {
  const lock = path.join(session.dir, 'session.lock');
  let fd;
  try {
    fd = fs.openSync(lock, 'wx', 0o600);
    fs.writeFileSync(fd, `${process.pid}\n`);
  } catch {
    throw new Error('session busy');
  }
  try {
    return await fn();
  } finally {
    try { fs.closeSync(fd); } catch { /* ignore */ }
    fs.rmSync(lock, { force: true });
  }
}
