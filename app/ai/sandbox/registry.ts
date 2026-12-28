import { isAbsolute } from 'node:path';
import { types } from 'node:util';
import { cpuQuota, DockerExecution, DockerFailure, type DockerOptions } from './docker';
import {
  checkId, positive, runInSandbox, SandboxError, type SandboxErrorCode, type SandboxLimits,
} from './sandbox';

export interface SandboxTask<Caller> {
  operation: string;
  /** 本机已审查的完整 sha256 镜像 ID。 */
  image: string;
  /** 固定的容器内程序绝对路径与参数。 */
  command: readonly string[];
  limits: SandboxLimits & { maxInputBytes: number };
  cleanupTimeoutMs?: number;
  /** 由应用核验调用者、归属和有效期。只返回获准读取的单份内容，拒绝时返回 null。 */
  authorize(inputRef: string, caller: Caller, signal: AbortSignal):
    string | Uint8Array | null | Promise<string | Uint8Array | null>;
}

export interface SandboxCall {
  operation: string;
  inputRef: string;
  runId?: string;
  signal?: AbortSignal;
}

export type SandboxTaskCode = SandboxErrorCode | 'SANDBOX_UNKNOWN_TASK' | 'SANDBOX_INVALID_REQUEST'
  | 'SANDBOX_FORBIDDEN' | 'SANDBOX_INPUT_LIMIT' | 'SANDBOX_UNAVAILABLE';

export interface SandboxReceipt {
  readonly executionId?: string;
  readonly runId?: string;
  readonly operation?: string;
  readonly limits?: Readonly<SandboxTask<unknown>['limits']>;
  readonly status: 'succeeded' | 'blocked' | 'failed';
  readonly code?: SandboxTaskCode;
  readonly cleanup: 'not-needed' | 'confirmed' | 'unconfirmed';
  readonly cleanupCode?: SandboxErrorCode;
}

export type SandboxResult =
  | { ok: true; receipt: SandboxReceipt; output: string }
  | { ok: false; receipt: SandboxReceipt };

function register<Caller>(task: SandboxTask<Caller>) {
  const { operation, image, command, limits, authorize, cleanupTimeoutMs = 5000 } = task;
  if (typeof operation !== 'string' || !/^[\w][\w-]{0,127}$/.test(operation)
    || typeof image !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(image)
    || typeof authorize !== 'function' || !Array.isArray(command) || !limits) {
    throw new TypeError('Invalid sandbox task');
  }
  const argv = Array.from(command);
  if (!argv.length || argv.some(arg => typeof arg !== 'string' || arg.includes('\0')) || !argv[0].startsWith('/')) {
    throw new TypeError('Invalid sandbox command');
  }
  const budget = Object.freeze({
    timeoutMs: positive(limits.timeoutMs, 'timeoutMs', 2147483647),
    cpuTimeMs: positive(limits.cpuTimeMs, 'cpuTimeMs', 2147483647),
    memoryMb: positive(limits.memoryMb, 'memoryMb', 2147483647),
    maxInputBytes: positive(limits.maxInputBytes, 'maxInputBytes', 2147483647),
    maxOutputBytes: positive(limits.maxOutputBytes, 'maxOutputBytes', 2147483647),
  });
  if (budget.memoryMb < 6 || cpuQuota(budget) < 1000) throw new RangeError('Unsupported sandbox limits');
  positive(cleanupTimeoutMs, 'cleanupTimeoutMs', 2147483647);
  return { operation, image, command: argv, limits: budget, authorize, cleanupTimeoutMs };
}

function blocked(code: SandboxTaskCode): SandboxResult {
  return { ok: false, receipt: Object.freeze({ status: 'blocked', code, cleanup: 'not-needed' }) };
}

/** 显式登记本地 Linux 容器任务。不扫描业务代码，不在导入或登记时启动 Docker。 */
export function createSandbox<Caller>(definitions: readonly SandboxTask<Caller>[], options: DockerOptions = {}) {
  const { dockerPath, socketPath = '/var/run/docker.sock' } = options;
  if ((dockerPath !== undefined && !isAbsolute(dockerPath)) || !isAbsolute(socketPath)) {
    throw new TypeError('Expected local sandbox paths');
  }
  const engine = { dockerPath: dockerPath ?? 'docker', socketPath };
  const tasks = new Map<string, ReturnType<typeof register<Caller>>>();
  for (const definition of definitions) {
    const task = register(definition);
    if (tasks.has(task.operation)) throw new TypeError('Duplicate sandbox operation');
    tasks.set(task.operation, task);
  }

  async function run(call: SandboxCall, caller: Caller): Promise<SandboxResult> {
    const { operation, inputRef, runId, signal } = call;
    const task = tasks.get(operation);
    if (!task) return blocked('SANDBOX_UNKNOWN_TASK');
    try {
      checkId(inputRef, 'inputRef');
      if (runId !== undefined) checkId(runId, 'runId');
    } catch {
      return blocked('SANDBOX_INVALID_REQUEST');
    }
    if (caller == null) return blocked('SANDBOX_FORBIDDEN');
    if (signal !== undefined && !(signal instanceof AbortSignal)) return blocked('SANDBOX_INVALID_REQUEST');
    if (signal?.aborted) return blocked('SANDBOX_ABORTED');

    const { limits, authorize, cleanupTimeoutMs } = task;
    let job: DockerExecution | undefined;
    let executionId: string | undefined;
    let denied: SandboxTaskCode | undefined;
    let reason: SandboxTaskCode | undefined;
    const receipt = (fields: Pick<SandboxReceipt, 'status' | 'code' | 'cleanupCode'>): SandboxReceipt => Object.freeze({
      executionId, runId, operation, limits, ...fields,
      cleanup: fields.cleanupCode ? 'unconfirmed' : job?.cleanupState ?? 'not-needed',
    });

    try {
      const output = await runInSandbox({
        async execute(request, stop) {
          executionId = request.executionId;
          let value: string | Uint8Array | null;
          try {
            value = await authorize(inputRef, caller, stop);
          } catch {
            value = null;
          }
          stop.throwIfAborted();
          if (typeof value !== 'string' && (!types.isUint8Array(value) || types.isSharedArrayBuffer(value.buffer))) {
            denied = 'SANDBOX_FORBIDDEN';
            throw new Error(denied);
          }
          // 最多复制上限加一个字节。不能依赖对象上可被遮蔽的 byteLength 或 valueOf。
          const input = typeof value === 'string'
            ? (Buffer.byteLength(value) <= limits.maxInputBytes ? Buffer.from(value, 'utf8') : null)
            : Buffer.copyBytesFrom(value, 0, limits.maxInputBytes + 1);
          if (!input || input.length > limits.maxInputBytes) {
            denied = 'SANDBOX_INPUT_LIMIT';
            throw new Error(denied);
          }
          job = new DockerExecution(engine, task, request.executionId);
          try {
            return await job.execute(input, stop);
          } catch (error) {
            if (error instanceof DockerFailure) reason = error.code;
            throw error;
          }
        },
        async cleanup(_id, stop) {
          await job?.cleanup(stop);
          if (job?.cleanupState === 'unconfirmed') throw new Error('Sandbox cleanup unconfirmed');
        },
      }, { operation, inputRef, limits, runId, signal, cleanupTimeoutMs });
      return { ok: true, receipt: receipt({ status: 'succeeded' }), output };
    } catch (error) {
      const primary = error instanceof SandboxError ? error.code : 'SANDBOX_EXECUTION_FAILED';
      const cleanupCode = primary === 'SANDBOX_CLEANUP_FAILED' || primary === 'SANDBOX_CLEANUP_TIMEOUT'
        ? primary : error instanceof SandboxError ? error.cleanupCode : undefined;
      const code = primary === 'SANDBOX_EXECUTION_FAILED' ? denied ?? reason ?? primary : primary;
      return { ok: false, receipt: receipt({ status: denied ? 'blocked' : 'failed', code, cleanupCode }) };
    }
  }

  return { run };
}
