import 'reflect-metadata';
import { INestApplicationContext, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import glob from 'glob';
import path from 'node:path';
import { AppModule } from '../app.module';
import { BootstrapOptions } from '../config/bootstrap-options';

export interface JobContext<TInput = unknown> {
  readonly name: string;
  readonly input: TInput;
  readonly signal: AbortSignal;
  get<T>(token: Type<T> | string | symbol): T;
}

export interface JobDefinition<TInput = unknown, TResult = unknown> {
  name: string;
  run(ctx: JobContext<TInput>): TResult | Promise<TResult>;
}

export interface JobOptions {
  input?: unknown;
  signal?: AbortSignal;
  /** 业务 run 的执行时限。初始化和关闭 Nest 上下文不计入。 */
  timeoutMs?: number;
  bootstrap?: BootstrapOptions;
}

function validName(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !/\s/.test(value);
}

function findJob(name: string): JobDefinition {
  const jobs = new Map<string, JobDefinition>();
  const cwd = path.resolve('dist/jobs');
  const files = glob.sync('**/*.job.js', { cwd, nodir: true }).sort();
  for (const file of files) {
    const mod = require(path.join(cwd, file));
    const job = mod?.default ?? mod;
    if (!validName(job?.name) || typeof job?.run !== 'function') {
      throw new Error(`Invalid job in ${file}: expected { name, run }`);
    }
    if (jobs.has(job.name)) {
      throw new Error(`Duplicate job name: ${job.name} (${file})`);
    }
    jobs.set(job.name, job);
  }
  const job = jobs.get(name);
  if (!job) throw new Error(`Unknown job: ${name} (searched dist/jobs/**/*.job.js)`);
  return job;
}

async function execute(
  app: INestApplicationContext,
  job: JobDefinition,
  { input, signal: parent, timeoutMs }: JobOptions,
): Promise<unknown> {
  const controller = new AbortController();
  const signal = parent ? AbortSignal.any([parent, controller.signal]) : controller.signal;
  signal.throwIfAborted();

  let timer: NodeJS.Timeout | undefined;
  if (timeoutMs !== undefined) {
    // 保持计时器存活，即使 run 返回的 Promise 本身不持有事件循环。
    timer = setTimeout(() => {
      const error = new Error(`Job "${job.name}" timed out after ${timeoutMs} ms`);
      error.name = 'TimeoutError';
      controller.abort(error);
    }, timeoutMs);
  }

  let onAbort!: () => void;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
  });
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    const ctx: JobContext = {
      name: job.name,
      input,
      signal,
      get: (token) => app.get(token, { strict: false }),
    };
    const task = Promise.resolve().then(() => {
      signal.throwIfAborted();
      return job.run(ctx);
    });
    return await Promise.race([aborted, task]);
  } finally {
    if (timer) clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

/** 在独立 Nest 上下文里执行一次任务，直接返回业务结果。 */
export async function jobStart<TResult = unknown>(
  name: string,
  options: JobOptions = {},
): Promise<TResult> {
  if (!validName(name)) throw new Error('A job name without whitespace is required');
  const { timeoutMs } = options;
  if (timeoutMs !== undefined &&
      (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2147483647)) {
    throw new RangeError('timeoutMs must be an integer between 1 and 2147483647');
  }

  const started = Date.now();
  const prefix = `[Elpis Job] ${name}`;
  console.log(`${prefix} started`);
  try {
    options.signal?.throwIfAborted();
    const root = AppModule.register(options.bootstrap, 'job');
    const job = findJob(name);
    const app = await NestFactory.createApplicationContext(root, { abortOnError: false });
    let result: unknown;
    try {
      result = await execute(app, job, options);
    } finally {
      await app.close();
    }
    console.log(`${prefix} completed in ${Date.now() - started} ms`);
    return result as TResult;
  } catch (error) {
    const status = options.signal?.aborted ? 'cancelled'
      : error instanceof Error && error.name === 'TimeoutError' ? 'timed out' : 'failed';
    console.error(`${prefix} ${status} after ${Date.now() - started} ms`);
    throw error;
  }
}
