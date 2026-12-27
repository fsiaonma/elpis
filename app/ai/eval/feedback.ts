import { createHash } from 'node:crypto';
import { types } from 'node:util';
import type { TraceRun } from '../store/store.interface';
import type { AssertSpec } from './assertions';

const sources = ['user', 'observe', 'eval'] as const;

export interface RunFeedback {
  runId: string;
  source: typeof sources[number];
  correction: string;
}

export interface FeedbackExample {
  input: string;
  /** 修正后的回答应包含的脱敏片段。 */
  expectedText: string;
}

/** 由应用按业务规则提取可回放的文本。返回 null 丢弃此条反馈。 */
export type FeedbackRedactor = (fields: {
  input: unknown;
  correction: string;
}) => FeedbackExample | null;

export interface FeedbackCandidate {
  id: string;
  runId: string;
  agentName: string;
  sources: RunFeedback['source'][];
  status: 'pending';
  example: FeedbackExample;
}

/** 平台在人工审核后独立提供，不能从反馈提交内容中读取。 */
export interface FeedbackReview {
  candidateId: string;
  reviewerId: string;
  status: 'confirmed' | 'rejected';
}

export interface FeedbackEvalCase {
  id: string;
  agent: string;
  input: string;
  assert: AssertSpec;
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

// 仅按回放内容和所属运行去重，新增来源无需重复审核。
function candidateId(runId: string, agent: string, { input, expectedText }: FeedbackExample): string {
  const key = JSON.stringify([runId, agent, input, expectedText]);
  return `feedback-${createHash('sha256').update(key).digest('hex')}`;
}

// 只读取一次允许导出的两个字段，校验、生成 ID 和回放使用同一份值。
function readExample(value: FeedbackExample): FeedbackExample | null {
  const { input, expectedText } = value ?? {};
  return hasText(input) && hasText(expectedText) ? { input, expectedText } : null;
}

// structuredClone 会保留共享内存。只遍历副本，避免重复读取原输入的访问器。
function assertIsolated(value: unknown, seen = new WeakSet<object>()): void {
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  if (types.isSharedArrayBuffer(value) || ('buffer' in value && types.isSharedArrayBuffer(value.buffer))) {
    throw new TypeError('Shared feedback input');
  }
  if (ArrayBuffer.isView(value)) return;
  if (value instanceof Map || value instanceof Set) {
    for (const [key, item] of value.entries()) {
      assertIsolated(key, seen);
      assertIsolated(item, seen);
    }
  } else {
    for (const key of Object.getOwnPropertyNames(value)) {
      assertIsolated(Reflect.get(value, key), seen);
    }
  }
}

function validSources(origins: RunFeedback['source'][]): boolean {
  if (!Array.isArray(origins) || !origins.length) return false;
  for (const source of origins) {
    if (!sources.includes(source)) return false;
  }
  return true;
}

function redactExample(
  trace: TraceRun,
  correction: string,
  redact: FeedbackRedactor,
): FeedbackExample | null {
  try {
    const input = structuredClone(trace.input);
    assertIsolated(input);
    const result = redact({ input, correction });
    if (result === null) return null;
    if (types.isPromise(result)) {
      // 误传异步策略时仍同步拒绝，并处理可能携带原文的迟到异常。
      void result.catch(() => undefined);
    } else {
      const example = readExample(result);
      if (example) return example;
    }
  } catch {
    // 业务异常可能包含原始载荷。
    throw new Error('Feedback redaction failed');
  }
  throw new TypeError('Feedback redactor must return non-empty input and expectedText or null');
}

/** 一条 Trace 对应多条反馈。候选与原 Trace 分开保存。 */
export function createFeedbackCandidates(
  trace: TraceRun,
  feedback: readonly RunFeedback[],
  redact: FeedbackRedactor,
): FeedbackCandidate[] {
  const { runId, agentName } = trace;
  if (!hasText(runId) || !hasText(agentName)) {
    throw new TypeError('Feedback requires a Trace with runId and agentName');
  }
  if (typeof redact !== 'function') throw new TypeError('Feedback redactor is required');

  const candidates = new Map<string, FeedbackCandidate>();
  for (const { runId: feedbackRunId, source, correction } of feedback) {
    if (feedbackRunId !== runId) throw new Error('Feedback runId does not match the Trace');
    if (!sources.includes(source) || !hasText(correction)) {
      throw new TypeError('Invalid feedback source or correction');
    }
    const example = redactExample(trace, correction, redact);
    if (!example) continue;

    const id = candidateId(runId, agentName, example);
    const existing = candidates.get(id);
    if (existing) {
      if (!existing.sources.includes(source)) existing.sources.push(source);
    } else {
      candidates.set(id, { id, runId, agentName, sources: [source], status: 'pending', example });
    }
  }
  return [...candidates.values()];
}

/** 生成审核标识与导出回放用例时使用同一份内容校验。 */
export function readPendingCandidate(
  candidate: FeedbackCandidate,
  acceptId?: (id: string) => boolean,
): FeedbackCandidate | undefined {
  if (!candidate || candidate.status !== 'pending') return;
  const { id } = candidate;
  if (acceptId && !acceptId(id)) return;
  const { runId, agentName, sources: origins, example: stored } = candidate;
  if (!hasText(runId) || !hasText(agentName) || !validSources(origins)) return;
  const example = readExample(stored);
  if (!example || id !== candidateId(runId, agentName, example)) return;
  return { id, runId, agentName, sources: origins, example, status: 'pending' };
}

/** 只导出有明确人工确认且内容仍匹配的候选，每个 ID 最多一次。 */
export function confirmedFeedbackCases(
  candidates: readonly FeedbackCandidate[],
  reviews: readonly FeedbackReview[] = [],
): FeedbackEvalCase[] {
  const confirmed = new Set<string>();
  const blocked = new Set<string>();
  for (const review of reviews) {
    if (!review) continue;
    const { candidateId: id, reviewerId, status } = review;
    if (!hasText(id)) continue;
    if (status === 'confirmed' && hasText(reviewerId)) confirmed.add(id);
    else blocked.add(id);
  }

  const cases: FeedbackEvalCase[] = [];
  const approved = (id: string) => confirmed.has(id) && !blocked.has(id);
  for (const candidate of candidates) {
    const pending = readPendingCandidate(candidate, approved);
    if (!pending) continue;
    const { id, agentName, example } = pending;
    cases.push({
      id,
      agent: agentName,
      input: example.input,
      assert: { outputContainsAny: [example.expectedText] },
    });
    confirmed.delete(id);
  }
  return cases;
}
