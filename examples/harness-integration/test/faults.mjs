import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mock } from 'node:test';
import { requestCount } from '../lib/sandbox.mjs';

function observeReceipt(receipt, extra = {}) {
  return {
    status: receipt.status ?? null,
    cleaned: receipt.cleaned ?? null,
    serviceCode: receipt.serviceCode ?? receipt.code ?? null,
    cleanupCode: receipt.cleanupCode ?? null,
    cleanupServiceCode: receipt.cleanupServiceCode ?? null,
    code: receipt.code ?? null,
    summary: receipt.summary,
    consumed: receipt.cleaned === true && (receipt.status === 'succeeded' || receipt.status === 'failed')
      && receipt.status !== 'timeout',
    ...extra,
  };
}

export async function runFault(runtime, kind, csv) {
  if (kind === 'cancel') {
    const before = requestCount();
    runtime.beginTrace();
    const receipt = await runtime.client({
      operation: 'check_latency_budget',
      mime: 'text/csv',
      bytes: Buffer.from(csv),
      signal: AbortSignal.abort(),
    });
    return observeReceipt(receipt, { requestsUnchanged: requestCount() === before });
  }
  if (kind === 'disable') {
    runtime.enabled.pop();
    try {
      runtime.beginTrace();
      const receipt = await runtime.client({
        operation: 'check_latency_budget',
        mime: 'text/csv',
        bytes: Buffer.from(csv),
      });
      const observed = runtime.observe();
      return observeReceipt(receipt, { methods: observed.methods });
    } finally {
      runtime.enabled.push('check_latency_budget');
    }
  }
  if (kind === 'cleanup' || kind === 'dual') {
    mock.method(runtime.life, 'cleanup', async () => {
      throw new runtime.Failure(503, 'SANDBOX_CLEANUP_FAILED');
    }, { times: 1 });
    runtime.beginTrace();
    const startedAt = new Date().toISOString();
    const payload = kind === 'dual' ? '90\n\n120\n' : csv;
    const record = await runtime.reviewLatency(runtime.client, payload, {
      runId: `${kind}-${randomUUID()}`,
      controlled: true,
    });
    const observed = runtime.observe();
    return {
      ...observeReceipt(record.receipt, {
        methods: observed.methods,
        startedAt,
        endedAt: new Date().toISOString(),
        output: record.output,
        callError: record.callError,
      }),
    };
  }
  if (kind === 'late') {
    const methods = [];
    let release;
    const received = new Promise(resolve => { release = resolve; });
    const server = createServer((req, res) => {
      methods.push(req.method);
      req.resume();
      if (req.method === 'PUT') return release(res);
      const data = req.method === 'POST'
        ? { inputRef: 'x'.repeat(43), expiresAt: Date.now() + 60000 }
        : { cleaned: true };
      res.end(JSON.stringify({ success: true, data }));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const run = runtime.createClient({ port: server.address().port, token: randomBytes(32).toString('hex') });
      mock.timers.enable({ apis: ['setTimeout'] });
      const pending = run({ operation: 'check_latency_budget', bytes: Buffer.from(csv), mime: 'text/csv' });
      const late = await received;
      mock.timers.tick(15000);
      const receipt = await pending;
      mock.timers.reset();
      late.end(JSON.stringify({
        success: true,
        data: { result: { count: 6, thresholdMs: 200, exceededCount: 1, withinBudget: false } },
      }));
      await new Promise(resolve => setImmediate(resolve));
      return observeReceipt(receipt, { methods });
    } finally {
      server.closeAllConnections();
      server.close();
    }
  }
  throw new Error('unknown fault');
}
