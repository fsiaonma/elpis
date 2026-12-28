import { randomUUID } from 'node:crypto';
import { addAbortListener } from 'node:events';
import { performance } from 'node:perf_hooks';

const MAX_TIMER_MS = 2_147_483_647;

export interface SandboxLimits {
  timeoutMs: number;
  cpuTimeMs: number;
  memoryMb: number;
  maxOutputBytes: number;
}

export interface SandboxRequest {
  readonly executionId: string;
  readonly runId?: string;
  readonly operation: string;
  /** 由应用授权的资源引用，不接受宿主文件路径。 */
  readonly inputRef: string;
  readonly limits: Readonly<SandboxLimits>;
}

export interface SandboxOptions extends Omit<SandboxRequest, 'executionId'> {
  signal?: AbortSignal;
  cleanupTimeoutMs?: number;
}

/** 外部执行环境负责授权、隔离、强制限额和终止。 */
export interface SandboxAdapter {
  execute(request: SandboxRequest, signal: AbortSignal): Promise<string>;
  /** 按执行 ID 终止并回收资源。需幂等且兼容启动失败或请求仍在途。 */
  cleanup(executionId: string, signal: AbortSignal): Promise<void>;
}

export type SandboxErrorCode =
  | 'SANDBOX_ABORTED'
  | 'SANDBOX_TIMEOUT'
  | 'SANDBOX_EXECUTION_FAILED'
  | 'SANDBOX_INVALID_OUTPUT'
  | 'SANDBOX_OUTPUT_LIMIT'
  | 'SANDBOX_CLEANUP_FAILED'
  | 'SANDBOX_CLEANUP_TIMEOUT';

export class SandboxError extends Error {
  constructor(readonly code: SandboxErrorCode, readonly cleanupCode?: SandboxErrorCode) {
    super(cleanupCode ? `${code} (${cleanupCode})` : code);
    this.name = 'SandboxError';
  }
}

export function positive(value: number, name: string, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isSafeInteger(value) || value <= 0 || value > max) {
    throw new RangeError(`Invalid sandbox ${name}`);
  }
  return value;
}

export function checkId(value: string, name: string): void {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new TypeError(`Invalid sandbox ${name}`);
  }
}

function buildRequest({ operation, inputRef, runId, limits }: SandboxOptions): SandboxRequest {
  checkId(operation, 'operation');
  checkId(inputRef, 'inputRef');
  if (runId !== undefined) checkId(runId, 'runId');
  if (!limits) throw new TypeError('Sandbox limits are required');

  return Object.freeze({
    executionId: randomUUID(),
    ...(runId !== undefined ? { runId } : {}),
    operation,
    inputRef,
    limits: Object.freeze({
      timeoutMs: positive(limits.timeoutMs, 'timeoutMs', MAX_TIMER_MS),
      cpuTimeMs: positive(limits.cpuTimeMs, 'cpuTimeMs'),
      memoryMb: positive(limits.memoryMb, 'memoryMb'),
      maxOutputBytes: positive(limits.maxOutputBytes, 'maxOutputBytes'),
    }),
  });
}

// 在分派前固定两个方法，防止执行期间适配器更新影响本次清理。
function bindAdapter(adapter: SandboxAdapter): SandboxAdapter {
  try {
    const { execute, cleanup } = adapter;
    if (typeof execute === 'function' && typeof cleanup === 'function') {
      return { execute: execute.bind(adapter), cleanup: cleanup.bind(adapter) };
    }
  } catch {
    // 延迟初始化的属性可能抛出包含服务配置的异常。
  }
  throw new TypeError('Sandbox adapter must implement execute and cleanup');
}

// 即使适配器忽略信号，也要结束本地等待。迟到的结果不能改变已完成的调用。
async function invoke<T>(
  phase: 'execute' | 'cleanup',
  timeoutMs: number,
  call: (signal: AbortSignal) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const { signal } = controller;
  const timeoutCode = phase === 'execute' ? 'SANDBOX_TIMEOUT' : 'SANDBOX_CLEANUP_TIMEOUT';
  const failureCode = phase === 'execute' ? 'SANDBOX_EXECUTION_FAILED' : 'SANDBOX_CLEANUP_FAILED';
  const deadline = performance.now() + timeoutMs;
  let timer: NodeJS.Timeout | undefined;
  let subscription: ReturnType<typeof addAbortListener> | undefined;
  try {
    return await new Promise<T>((resolve, reject) => {
      const stop = (code: SandboxErrorCode) => {
        if (signal.aborted) return;
        // 适配器可以给 signal.reason 附加诊断，调用方只接收独立的固定错误。
        reject(new SandboxError(code));
        controller.abort(new SandboxError(code));
      };
      const onTime = () => {
        // 事件循环阻塞时，Promise 的回调可能先于已经到期的定时器执行。
        if (performance.now() >= deadline) stop(timeoutCode);
        return !signal.aborted;
      };
      const fail = () => {
        if (onTime()) reject(new SandboxError(failureCode));
      };

      timer = setTimeout(() => stop(timeoutCode), timeoutMs);
      if (parent) subscription = addAbortListener(parent, () => stop('SANDBOX_ABORTED'));
      try {
        Promise.resolve(call(signal)).then(value => {
          if (onTime()) resolve(value);
        }, fail);
      } catch {
        fail();
      }
    });
  } finally {
    clearTimeout(timer);
    subscription?.[Symbol.dispose]();
  }
}

/** 显式委托一次外部任务。没有本地执行或回退路径。 */
export async function runInSandbox(adapter: SandboxAdapter, options: SandboxOptions): Promise<string> {
  const { execute, cleanup } = bindAdapter(adapter);
  const request = buildRequest(options);
  const { executionId, limits } = request;
  const { signal, cleanupTimeoutMs = 1000 } = options;
  positive(cleanupTimeoutMs, 'cleanupTimeoutMs', MAX_TIMER_MS);
  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw new TypeError('Invalid sandbox signal');
  }
  if (signal?.aborted) throw new SandboxError('SANDBOX_ABORTED');

  let output: string;
  let failure: SandboxError | undefined;
  try {
    output = await invoke('execute', limits.timeoutMs, s => execute(request, s), signal);
    if (typeof output !== 'string') throw new SandboxError('SANDBOX_INVALID_OUTPUT');
    if (Buffer.byteLength(output, 'utf8') > limits.maxOutputBytes) {
      throw new SandboxError('SANDBOX_OUTPUT_LIMIT');
    }
  } catch (error) {
    if (error instanceof SandboxError) failure = error;
    throw error;
  } finally {
    // 取消执行后仍需允许适配器清理，所以清理不沿用已中止的信号。
    try {
      await invoke('cleanup', cleanupTimeoutMs, s => cleanup(executionId, s));
    } catch (error) {
      const priorCode = failure?.code ?? (signal?.aborted ? 'SANDBOX_ABORTED' : undefined);
      if (priorCode && error instanceof SandboxError) throw new SandboxError(priorCode, error.code);
      throw error;
    }
  }
  if (signal?.aborted) throw new SandboxError('SANDBOX_ABORTED');
  return output;
}
