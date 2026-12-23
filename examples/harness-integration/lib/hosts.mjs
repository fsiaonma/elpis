import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireLab } from './lab.mjs';

const libDir = path.dirname(fileURLToPath(import.meta.url));

function startHost(script, extraEnv) {
  const child = spawn(process.execPath, [script], {
    cwd: libDir,
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: process.env.TMPDIR,
      HARNESS_LAB: process.env.HARNESS_LAB,
      IP: '127.0.0.1',
      PORT: '0',
      _ENV: 'test',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', () => {});
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('service start failed'));
    }, 25000);
    child.stdout.on('data', chunk => {
      stdout += chunk;
      const line = stdout.split('\n').find(Boolean);
      if (!line) return;
      try {
        const info = JSON.parse(line);
        if (info?.address === '127.0.0.1' && Number.isInteger(info.port)) {
          clearTimeout(timer);
          resolve(info);
        }
      } catch {
        // wait for a full JSON line
      }
    });
    child.on('exit', () => {
      clearTimeout(timer);
      reject(new Error('service start failed'));
    });
  });
  return {
    child,
    ready,
    async close() {
      if (child.exitCode !== null || child.signalCode) return;
      child.kill('SIGTERM');
      await new Promise(resolve => {
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          resolve();
        }, 4000);
        child.on('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}

export async function startObserveHost(session) {
  requireLab();
  const state = path.join(session.dir, 'observe');
  const host = startHost(path.join(libDir, 'observe-host.mjs'), {
    OBSERVE_ALLOWED_LOCAL_ROOTS: state,
    ELPIS_RAG_DATA_DIR: state,
    DATABASE_PATH: path.join(state, 'observe.db'),
    DASHBOARD_DIR: state,
    HOST: '127.0.0.1',
  });
  try {
    const info = await host.ready;
    return { ...host, ...info, base: `http://127.0.0.1:${info.port}` };
  } catch (error) {
    await host.close();
    throw error;
  }
}

export async function startEvalHost(session) {
  requireLab();
  const dataDir = path.join(session.dir, 'eval');
  const host = startHost(path.join(libDir, 'eval-host.mjs'), {
    EVAL_DATA_DIR: dataDir,
    EVAL_ALLOWED_LOCAL_ROOTS: session.dir,
  });
  try {
    const info = await host.ready;
    return { ...host, ...info, base: `http://127.0.0.1:${info.port}` };
  } catch (error) {
    await host.close();
    throw error;
  }
}
