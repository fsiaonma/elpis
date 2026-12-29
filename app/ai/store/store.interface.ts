export interface TraceRun {
  runId: string;
  agentName?: string;
  /** 仅服务端使用。旧记录和未绑定的进程内运行没有此字段。 */
  owner?: string;
  input?: unknown;
  output?: string;
  steps: unknown[];
  createdAt?: string;
  /** 仅摘要模式。无输入、输出、身份或业务结果。 */
  summary?: { execution: 'running' | 'completed' | 'cancelled' | 'failed' };
}

export interface TraceStore {
  save(run: TraceRun, signal?: AbortSignal): Promise<void>;
  load(runId: string, signal?: AbortSignal): Promise<TraceRun | null>;
}

export interface TraceStoreOptions {
  /** 默认 full。summary 只写服务端执行摘要，终态必须能从 Store 立即回读。 */
  mode?: 'full' | 'summary';
  path?: string;
  use?: new (config: import('../../config/config.service').ConfigService) => TraceStore;
  timeoutMs?: number;
  shutdownMs?: number;
  retries?: number;
  maxPending?: number;
  maxRetained?: number;
  maxBytes?: number;
}

export interface MemoryEntry {
  role: 'user' | 'assistant';
  content: string;
}

export interface ThreadCheckpoint {
  threadId: string;
  messages: MemoryEntry[];
  updatedAt: number;
}

export interface MemoryStore {
  save(checkpoint: ThreadCheckpoint): Promise<void>;
  load(threadId: string): Promise<ThreadCheckpoint | null>;
  delete?(threadId: string): Promise<void>;
}

export interface VectorRecord {
  id: string;
  docId: string;
  text: string;
  embedding: number[];
  meta?: Record<string, unknown>;
}

export interface VectorQueryHit {
  id: string;
  docId: string;
  text: string;
  score: number;
  meta?: Record<string, unknown>;
}

export interface VectorStore {
  upsert(records: VectorRecord[]): Promise<void>;
  query(embedding: number[], topK: number): Promise<VectorQueryHit[]>;
}

export const TRACE_STORE = Symbol('TRACE_STORE');
export const MEMORY_STORE = Symbol('MEMORY_STORE');
export const VECTOR_STORE = Symbol('VECTOR_STORE');
