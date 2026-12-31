import { isDeepStrictEqual } from 'node:util';
import { ToolResultOptions } from '../../contracts';

const MODEL_TEXT_LIMIT = 60;
const MODEL_PAYLOAD_LIMIT = 2400;
const RAG_HIT_TEXT_LIMIT = 500;
const RAG_EXCERPT_LIMIT = 120;
const DROPPED_KEYS = new Set([
  'raw_text',
  'highlights',
  'description',
  'jd_text',
  'resumeText',
]);

// 未配置 maxTextLength 时沿用原规则：超过 60 字符的字符串保留前 40 个字符。
function clipModelText(value: string, textLimit?: number): string {
  if (textLimit === undefined) {
    if (value.length <= MODEL_TEXT_LIMIT) {
      return value;
    }
    return `${value.slice(0, 40)}…`;
  }
  if (value.length <= textLimit) {
    return value;
  }
  return `${value.slice(0, textLimit)}…`;
}

function positiveLimit(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : undefined;
}

function clipRagText(value: string, limit: number): string {
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit)}…`;
}

function compactInvokeAgentResult(result: unknown): Record<string, unknown> | null {
  if (!result || typeof result !== 'object') {
    return null;
  }

  const record = result as Record<string, unknown>;
  if (typeof record.runId === 'string' && typeof record.output === 'string') {
    return {
      runId: record.runId,
      output: record.output,
    };
  }

  if (record.ok === false && record.error !== undefined) {
    return {
      ok: false,
      error: compactToolErrorForModel(record.error),
    };
  }

  return null;
}

function compactRetrieveResult(result: unknown): Record<string, unknown> | null {
  if (!result || typeof result !== 'object') {
    return null;
  }

  const record = result as {
    hits?: Array<{ docId?: string; text?: string; score?: number }>;
  };

  if (!Array.isArray(record.hits)) {
    return null;
  }

  const byLevel = new Map<string, (typeof record.hits)[number]>();
  for (const hit of record.hits) {
    const docId = typeof hit.docId === 'string' ? hit.docId : '';
    const level = docId.match(/#(L[1-5])$/)?.[1] ?? '';
    if (!level || byLevel.has(level)) {
      continue;
    }
    byLevel.set(level, hit);
  }

  const selected =
    byLevel.size > 0
      ? (['L1', 'L2', 'L3', 'L4', 'L5'] as const).flatMap((level) => {
          const hit = byLevel.get(level);
          return hit ? [hit] : [];
        })
      : record.hits.slice(0, 5);

  return {
    hits: selected.map((hit) => {
      const excerptSource = typeof hit.text === 'string' ? hit.text : '';
      return {
        docId: hit.docId,
        excerpt: excerptSource
          ? clipRagText(excerptSource, RAG_EXCERPT_LIMIT)
          : undefined,
      };
    }),
  };
}

function compactArray(value: unknown[], depth: number, textLimit?: number): unknown {
  const objects = value.filter(
    (item): item is Record<string, unknown> =>
      !!item && typeof item === 'object' && !Array.isArray(item),
  );

  if (
    objects.length === value.length &&
    objects.length > 0 &&
    objects.every(
      (item) =>
        typeof item.docId !== 'string' &&
        (typeof item.requirementId === 'string' || typeof item.threshold === 'string'),
    )
  ) {
    return { requirementCount: objects.length };
  }

  if (
    objects.length === value.length &&
    objects.length > 0 &&
    objects.every((item) => typeof item.jobId === 'string')
  ) {
    return objects.slice(0, 20).map((item) => ({
      jobId: item.jobId,
      title:
        typeof item.title === 'string' ? clipModelText(item.title, textLimit) : undefined,
    }));
  }

  if (
    objects.length === value.length &&
    objects.length > 0 &&
    objects.every((item) => typeof item.id === 'string')
  ) {
    return objects.slice(0, 24).map((item) => ({
      id: item.id,
      docId: typeof item.docId === 'string' ? item.docId : undefined,
      score: typeof item.score === 'number' ? item.score : undefined,
      text:
        typeof item.text === 'string'
          ? clipRagText(item.text, RAG_HIT_TEXT_LIMIT)
          : undefined,
    }));
  }

  const head = value.slice(0, 8).map((item) => compactForModel(item, depth + 1, textLimit));
  if (value.length > 8) {
    return { count: value.length, head };
  }
  return head;
}

function compactForModel(value: unknown, depth: number, textLimit?: number): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (
      depth < 4 &&
      (trimmed.startsWith('{') || trimmed.startsWith('[')) &&
      trimmed.length > (textLimit ?? MODEL_TEXT_LIMIT)
    ) {
      try {
        return compactForModel(JSON.parse(trimmed) as unknown, depth + 1, textLimit);
      } catch {
        return clipModelText(value, textLimit);
      }
    }
    return clipModelText(value, textLimit);
  }

  if (Array.isArray(value)) {
    return compactArray(value, depth, textLimit);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  const record = value as Record<string, unknown>;
  if (record.basic && typeof record.basic === 'object') {
    const basic = record.basic as Record<string, unknown>;
    return { name: basic.name ?? null, fields: Object.keys(record) };
  }

  const compact: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    if (DROPPED_KEYS.has(key)) {
      continue;
    }
    if (key === 'excerpt' && typeof item === 'string') {
      compact[key] = clipRagText(item, RAG_EXCERPT_LIMIT);
      continue;
    }
    compact[key] = compactForModel(item, depth + 1, textLimit);
  }
  return compact;
}

function idsOnly(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => idsOnly(item));
  }
  if (!value || typeof value !== 'object') {
    return typeof value === 'string' ? clipModelText(value) : value;
  }

  const record = value as Record<string, unknown>;
  const kept: Record<string, unknown> = {};
  for (const key of [
    'jobId',
    'id',
    'docId',
    'title',
    'ok',
    'scanned',
    'count',
    'name',
    'requirementCount',
  ]) {
    if (key in record) {
      kept[key] = idsOnly(record[key]);
    }
  }
  if (typeof record.excerpt === 'string') {
    kept.excerpt = clipRagText(record.excerpt, RAG_EXCERPT_LIMIT);
  } else if (typeof record.text === 'string' && typeof record.docId === 'string') {
    kept.excerpt = clipRagText(record.text, RAG_EXCERPT_LIMIT);
  }
  if (Object.keys(kept).length > 0) {
    return kept;
  }
  return { fields: Object.keys(record).slice(0, 8) };
}

export function compactToolResultForModel(
  result: unknown,
  options?: ToolResultOptions,
): unknown {
  const textLimit = positiveLimit(options?.maxTextLength);
  return (
    compactInvokeAgentResult(result) ??
    compactRetrieveResult(result) ??
    compactForModel(result, 0, textLimit)
  );
}

export function compactToolErrorForModel(error: unknown): unknown {
  return compactForModel(error, 0);
}

// Compare with the JSON actually visible to the consumer. Projection (even to
// another array) is lossy. Never serialize the original again to discover this.
function observation(result: unknown, text: string, limit?: number): string | undefined {
  const payload = JSON.parse(text);
  payload.observation = isDeepStrictEqual(payload.result, result) ? 'complete' : 'summary';
  const annotated = JSON.stringify(payload);
  return limit === undefined || annotated.length <= limit ? annotated : undefined;
}

function serializeRaw(result: unknown, payloadLimit: number | undefined, includeStatus?: boolean): string {
  const payload = { ok: true, result };
  const text = JSON.stringify(payload);
  if (payloadLimit === undefined || text.length <= payloadLimit) {
    if (!includeStatus) return text;
    const annotated = observation(result, text, payloadLimit);
    if (annotated) return annotated;
  }
  return JSON.stringify({
    ok: true,
    ...(includeStatus ? { observation: 'truncated' } : {}),
    truncated: true,
    note: `结果过长，只保留前 ${payloadLimit} 个字符`,
    result: text.slice(0, payloadLimit),
  });
}

/**
 * 把 Skill / Tool 的执行结果转成回填给模型的文本。
 * 不传 options 时行为与原先一致：字符串截短，整体超过 2400 字符只保留 id。
 */
export function observeToolResult(
  success: boolean,
  result: unknown,
  error: unknown,
  options?: ToolResultOptions,
): string {
  if (success && options?.compact === false) {
    return serializeRaw(
      result,
      positiveLimit(options.maxPayloadLength),
      options.includeStatus,
    );
  }

  const payload = success
    ? { ok: true, result: compactToolResultForModel(result, options) }
    : { ok: false, error: compactToolErrorForModel(error) };
  const text = JSON.stringify(payload);
  const payloadLimit = (success ? positiveLimit(options?.maxPayloadLength) : undefined)
    ?? MODEL_PAYLOAD_LIMIT;
  const includeStatus = success && options?.includeStatus;
  if (text.length <= payloadLimit) {
    if (!includeStatus) return text;
    const annotated = observation(result, text, payloadLimit);
    if (annotated) return annotated;
  }
  return JSON.stringify({
    ok: success,
    ...(includeStatus ? { observation: 'truncated' } : {}),
    note: '结果过长，只保留下一个 tool 要用的 id',
    result: idsOnly(payload),
  });
}
