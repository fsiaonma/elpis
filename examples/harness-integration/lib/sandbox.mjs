import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { copyDir, requireLab } from './lab.mjs';
import { checkDispatch } from './dispatch.mjs';
import { loadIndexFile, saveIndex } from './index-store.mjs';
import { writeJson } from './lab.mjs';

let requests = 0;
let runtimeLock = Promise.resolve();

export function requestCount() {
  return requests;
}

export function serializeCsv(values, variant) {
  if (variant === 'before') return `${values.join('\n\n')}\n`;
  return `${values.map(String).join('\n')}\n`;
}

function whitelistReceipt(record, extra) {
  const receipt = record.receipt ?? {};
  return {
    recordKind: '应用侧 Skill 记录',
    runId: extra.runId,
    startedAt: extra.startedAt,
    endedAt: extra.endedAt,
    methods: extra.methods,
    isolated: extra.isolated,
    executionId: receipt.executionId ?? null,
    status: receipt.status ?? null,
    cleaned: receipt.cleaned ?? null,
    serviceCode: receipt.serviceCode ?? null,
    cleanupCode: receipt.cleanupCode ?? null,
    summary: receipt.summary,
    callError: record.callError ?? null,
    output: record.output,
    steps: (record.steps ?? []).map(step => {
      const plain = { type: step.type, name: step.name };
      if (step.error) plain.error = { code: step.error.code };
      return plain;
    }),
    consumed: extra.consumed,
  };
}

function consumable(receipt) {
  return receipt?.cleaned === true
    && (receipt.status === 'succeeded' || receipt.status === 'failed')
    && receipt.status !== 'timeout';
}

function deliverable(result, previousExecutionId) {
  return Array.isArray(result.methods)
    && result.methods.join(',') === 'POST,PUT,DELETE'
    && result.isolated === true
    && typeof result.executionId === 'string'
    && result.executionId !== previousExecutionId
    && result.cleaned === true
    && result.consumed === true;
}

async function withCwd(dir, fn) {
  const previous = process.cwd();
  process.chdir(dir);
  try {
    return await fn();
  } finally {
    process.chdir(previous);
  }
}

function restoreEnv(previousEnv) {
  if (!previousEnv) return;
  for (const [key, value] of Object.entries(previousEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

async function closeQuiet(fn) {
  try {
    await fn();
  } catch {
    // Best-effort cleanup after start failure or shutdown.
  }
}

export async function startRuntime() {
  let release;
  const previous = runtimeLock;
  runtimeLock = new Promise(resolve => { release = resolve; });
  await previous;
  try {
    return await openRuntime(release);
  } catch (error) {
    release();
    throw error;
  }
}

async function openRuntime(release) {
  const lab = requireLab();
  const sandbox = copyDir('sandbox');
  const req = createRequire(path.join(sandbox, 'package.json'));
  const { runnerServer } = req('./dist/runner/http');
  const { Lifecycle, Failure } = req('./dist/runner/lifecycle');
  const { checkBudget } = req('./operations/check_latency_budget/main');
  const { createClient } = req('./examples/agent-sandbox');
  const { reviewLatency } = req('./examples/agent-sandbox/skill-review');

  let sockDir;
  let stateDir;
  let life;
  let server;
  let app;
  let previousEnv;
  const token = randomBytes(32).toString('hex');
  const enabled = ['check_latency_budget'];
  const executed = [];
  const scopes = [];
  const trace = [];

  const teardown = async () => {
    await closeQuiet(() => app?.close());
    await closeQuiet(() => server && new Promise(resolve => server.close(resolve)));
    await closeQuiet(() => life?.close(true));
    if (sockDir) fs.rmSync(sockDir, { recursive: true, force: true });
    if (stateDir) fs.rmSync(stateDir, { recursive: true, force: true });
    restoreEnv(previousEnv);
  };

  try {
    sockDir = fs.mkdtempSync(path.join(lab, 'tmp', 's-'));
    const socket = path.join(sockDir, 'r.sock');
    if (Buffer.byteLength(socket) >= 104) throw new Error('socket path too long');
    stateDir = fs.mkdtempSync(path.join(lab, 'tmp', 'r-'));

    life = new Lifecycle(stateDir, {
      async run({ executionId, inputPath, operation }) {
        executed.push(executionId);
        if (operation !== 'check_latency_budget') {
          return { status: 'failed', cleanup: 'removed', exitCode: 5 };
        }
        const bytes = fs.readFileSync(inputPath);
        try {
          const output = checkBudget(bytes);
          return { status: 'succeeded', cleanup: 'removed', exitCode: 0, stdout: Buffer.from(JSON.stringify(output)) };
        } catch {
          return { status: 'failed', cleanup: 'removed', exitCode: 5 };
        }
      },
    }, async () => {}, Date.now, enabled);

    server = runnerServer(life);
    server.prependListener('request', reqIn => {
      requests += 1;
      const scope = reqIn.headers['x-sandbox-scope'];
      trace.push({
        method: reqIn.method,
        url: reqIn.url,
        at: Date.now(),
        scopeDigest: typeof scope === 'string' ? createHash('sha256').update(scope).digest('hex') : null,
      });
    });

    previousEnv = {
      SANDBOX_SERVICE_TOKEN: process.env.SANDBOX_SERVICE_TOKEN,
      SANDBOX_SOCKET: process.env.SANDBOX_SOCKET,
      PORT: process.env.PORT,
      IP: process.env.IP,
    };
    Object.assign(process.env, {
      _ENV: 'test',
      PORT: '0',
      IP: '127.0.0.1',
      SANDBOX_SERVICE_TOKEN: token,
      SANDBOX_SOCKET: socket,
    });

    await life.sweep();
    server.listen(socket);
    await once(server, 'listening');
    const write = process.stdout.write;
    try {
      process.stdout.write = () => true;
      app = await withCwd(sandbox, () => req('./server').start());
    } finally {
      process.stdout.write = write;
    }
    const address = app.getHttpServer().address();
    if (address.address !== '127.0.0.1') throw new Error('sandbox not on loopback');
    const client = createClient({ port: address.port, token });

    return {
      executed,
      trace,
      client,
      reviewLatency,
      createClient,
      token,
      port: address.port,
      enabled,
      life,
      Failure,
      async close() {
        try {
          await teardown();
        } finally {
          release();
        }
      },
      beginTrace() {
        trace.length = 0;
      },
      observe() {
        const methods = trace.map(item => item.method);
        const digests = [...new Set(trace.map(item => item.scopeDigest).filter(Boolean))];
        const isolated = digests.length === 1 && !scopes.includes(digests[0]);
        if (digests[0]) scopes.push(digests[0]);
        return { methods, isolated, executionId: executed.at(-1) ?? null, times: trace.map(item => item.at) };
      },
    };
  } catch (error) {
    await teardown();
    throw error;
  }
}

async function invoke(runtime, csv, runId, options = {}) {
  runtime.beginTrace();
  const startedAt = new Date().toISOString();
  const record = await runtime.reviewLatency(runtime.client, csv, {
    runId,
    controlled: true,
    ...(options.signal ? { signal: options.signal } : {}),
  });
  const endedAt = new Date().toISOString();
  const observed = runtime.observe();
  return whitelistReceipt(record, {
    runId,
    startedAt,
    endedAt,
    methods: observed.methods,
    isolated: observed.isolated,
    consumed: consumable(record.receipt),
  });
}

export async function runCsv(runtime, csv, runId) {
  return invoke(runtime, csv, runId);
}

export async function runVariant(session, runtime, variant) {
  const gate = await checkDispatch(session);
  if (!gate.allowed) {
    const error = new Error('dispatch blocked');
    error.gate = gate;
    throw error;
  }
  const vector = JSON.parse(fs.readFileSync(new URL('../fixtures/vector.json', import.meta.url), 'utf8'));
  const csv = serializeCsv(vector.values, variant);
  const runId = `${variant}-${randomUUID()}`;
  const result = await invoke(runtime, csv, runId);
  const previous = variant === 'after'
    ? loadIndexFile(session).before?.executionId
    : null;
  if (!deliverable(result, previous)) {
    const error = new Error('receipt not deliverable');
    throw error;
  }
  writeJson(path.join(session.dir, 'receipts', `${variant}.json`), result);
  const index = loadIndexFile(session);
  const bind = JSON.parse(fs.readFileSync(path.join(session.dir, 'bind.json'), 'utf8'));
  index.snapshot.digest = bind.snapshotDigest;
  index.repomap = {
    reportId: bind.repomap.reportId,
    reportDigest: bind.repomap.reportDigest,
    claimId: gate.claimId,
    contentDigest: bind.repomap.contentDigest,
    status: 'ready',
  };
  index.context = {
    reportId: bind.context.reportId,
    reportDigest: bind.context.reportDigest,
    knowledgeId: gate.knowledgeId,
    status: 'ready',
  };
  index[variant] = {
    variant,
    runId: result.runId,
    executionId: result.executionId,
    controlled: true,
    status: result.status,
    cleaned: result.cleaned,
    serviceCode: result.serviceCode,
    output: result.output,
    callError: result.callError,
    startedAt: result.startedAt,
    endedAt: result.endedAt,
    methods: result.methods,
  };
  saveIndex(session, index);
  return result;
}
