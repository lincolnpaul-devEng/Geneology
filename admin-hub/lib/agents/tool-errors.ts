import type { z } from 'zod';

/**
 * Agent infrastructure guards shared by every tool call:
 *  - classify failures (auth, permission, schema, rate limit, timeout, not
 *    configured, context overflow) so the model and the operator get an
 *    actionable reason instead of a raw stack or a bare "failed";
 *  - leniently coerce the argument mistakes models routinely make before a
 *    schema check rejects them;
 *  - cap what a tool hands back so one big result cannot overflow the context.
 */

export type ToolErrorKind =
  | 'auth'
  | 'permission'
  | 'schema'
  | 'rate_limit'
  | 'timeout'
  | 'not_configured'
  | 'context_overflow'
  | 'not_found'
  | 'unknown';

export type ToolFailure = {
  error: string;
  errorKind: ToolErrorKind;
  retryable: boolean;
  hint: string;
};

const HINTS: Record<ToolErrorKind, { retryable: boolean; hint: string }> = {
  auth: { retryable: false, hint: 'The credential was rejected or expired. Tell the operator to re-enter it in Connections (/integrations); do not retry.' },
  permission: { retryable: false, hint: 'The credential is valid but not allowed to do this (for example a read-only or anon key, or row-level security). Tell the operator which key or role is needed; do not retry.' },
  schema: { retryable: true, hint: 'The arguments did not match the tool. Fix them to the stated shape and call again.' },
  rate_limit: { retryable: true, hint: 'The service is rate-limiting. Wait or do something else first, then retry once.' },
  timeout: { retryable: true, hint: 'The service timed out. Retry once with a smaller request.' },
  not_configured: { retryable: false, hint: 'This integration is not set up. Tell the operator what to add in Connections (/integrations); do not retry.' },
  context_overflow: { retryable: true, hint: 'The request was too large. Narrow it (filters, paging, fewer items) and retry.' },
  not_found: { retryable: false, hint: 'The record does not exist. Look it up again before acting; do not guess ids.' },
  unknown: { retryable: false, hint: 'Report the error to the operator in plain words; do not claim the action worked.' },
};

export function classifyError(input: unknown): ToolErrorKind {
  const status = (input as { status?: unknown } | null)?.status;
  const raw = input instanceof Error ? input.message : typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const msg = raw.toLowerCase();
  if (status === 401 || /\b401\b|unauthori[sz]ed|invalid (api )?key|invalid token|token (has )?expired|expired token|authentication failed|invalid_grant|bad credentials/.test(msg)) return 'auth';
  if (status === 403 || /\b403\b|forbidden|permission denied|not allowed|row-level security|rls|insufficient (scope|permission)|access denied|read-only/.test(msg)) return 'permission';
  if (status === 429 || /\b429\b|rate.?limit|too many requests|quota/.test(msg)) return 'rate_limit';
  if (status === 404 || /\b404\b|no prospect with that id|no such|not found/.test(msg)) return 'not_found';
  if (/context.{0,20}(length|window)|maximum context|too many tokens|prompt is too long|\b413\b|payload too large|request too large/.test(msg)) return 'context_overflow';
  if (/timed? ?out|etimedout|aborted|deadline/.test(msg)) return 'timeout';
  if (/invalid arguments|zod|validation|expected .* received|required/.test(msg)) return 'schema';
  if (/not configured|missing .*(key|token|credential)|no .* connection is configured|not set up/.test(msg)) return 'not_configured';
  return 'unknown';
}

export function toolFailure(input: unknown, fallback = 'Tool failed'): ToolFailure {
  const message =
    input instanceof Error
      ? input.message
      : typeof input === 'string'
        ? input
        : (input as { error?: unknown } | null)?.error
          ? String((input as { error: unknown }).error)
          : fallback;
  const errorKind = classifyError(input instanceof Error || typeof input === 'string' ? input : (input as object) ?? message);
  const h = HINTS[errorKind];
  // Never leak secrets that an SDK put in a message.
  const safe = message
    .replace(/(bb_live_|sk-|sb_secret_|eyJ)[\w.\-]+/gi, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\s+/g, ' ')
    .slice(0, 400);
  return { error: safe, errorKind, retryable: h.retryable, hint: h.hint };
}

/** Add kind and hint to a tool result that already reports `error`. */
export function annotateFailure<T>(result: T): T | (T & Partial<ToolFailure>) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return result;
  const r = result as Record<string, unknown>;
  if (!r.error || r.errorKind) return result;
  const f = toolFailure(r.error as string);
  return { ...r, errorKind: f.errorKind, retryable: f.retryable, hint: f.hint } as T & Partial<ToolFailure>;
}

function describeShape(schema: z.ZodTypeAny): string {
  const shape = (schema as { shape?: Record<string, z.ZodTypeAny> }).shape;
  if (!shape) return '';
  return Object.entries(shape)
    .map(([k, v]) => {
      const def = (v as { _def?: { typeName?: string; type?: string } })._def;
      const t = (def?.typeName ?? def?.type ?? 'value').toString().replace(/^Zod/, '').toLowerCase();
      const opt = (v as { isOptional?: () => boolean }).isOptional?.() ? '?' : '';
      return `${k}${opt}: ${t}`;
    })
    .join(', ');
}

/**
 * Models send numbers as strings, "true" for booleans, JSON-in-a-string for
 * arrays, and null for omitted optionals. Try the strict parse first, then the
 * same input with those mistakes repaired. Otherwise explain the shape.
 */
export function parseToolArgs(
  schema: z.ZodTypeAny,
  raw: unknown,
): { ok: true; data: unknown; repaired: boolean } | { ok: false; message: string } {
  const strict = schema.safeParse(raw ?? {});
  if (strict.success) return { ok: true, data: strict.data, repaired: false };

  const repaired: Record<string, unknown> = {};
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const shape = (schema as { shape?: Record<string, z.ZodTypeAny> }).shape ?? {};
  for (const [k, v] of Object.entries(src)) {
    if (v === null || v === '') continue; // omitted optional
    const field = shape[k]?._def as { typeName?: string; type?: string; innerType?: { _def?: { typeName?: string; type?: string } } } | undefined;
    const inner = field?.innerType?._def ?? field;
    const kind = (inner?.typeName ?? inner?.type ?? '').toString().replace(/^Zod/, '').toLowerCase();
    if (typeof v === 'string') {
      const t = v.trim();
      if (kind === 'number' && t !== '' && !Number.isNaN(Number(t))) { repaired[k] = Number(t); continue; }
      if (kind === 'boolean' && /^(true|false)$/i.test(t)) { repaired[k] = t.toLowerCase() === 'true'; continue; }
      if (kind === 'array') {
        try {
          const parsed = JSON.parse(t);
          if (Array.isArray(parsed)) { repaired[k] = parsed; continue; }
        } catch {
          repaired[k] = t.split(',').map((x) => x.trim()).filter(Boolean);
          continue;
        }
      }
    }
    repaired[k] = v;
  }
  const second = schema.safeParse(repaired);
  if (second.success) return { ok: true, data: second.data, repaired: true };

  const issues = strict.error.issues.map((i) => `${i.path.join('.') || 'args'}: ${i.message}`).join('; ').slice(0, 300);
  const shapeText = describeShape(schema);
  return { ok: false, message: `${issues}${shapeText ? `. Expected { ${shapeText} }` : ''}` };
}

/** Keep a tool result inside a budget; arrays keep a prefix and say how many were dropped. */
export function capToolResult(result: unknown, maxChars = 12_000): unknown {
  let text: string;
  try {
    text = JSON.stringify(result) ?? '';
  } catch {
    return { error: 'Result could not be serialised', errorKind: 'unknown' };
  }
  if (text.length <= maxChars) return result;
  if (Array.isArray(result)) {
    const kept: unknown[] = [];
    let used = 200;
    for (const item of result) {
      const n = JSON.stringify(item).length + 1;
      if (used + n > maxChars) break;
      kept.push(item);
      used += n;
    }
    return { items: kept, truncated: true, totalItems: result.length, shown: kept.length, hint: 'Result too large; narrow it with filters or paging.' };
  }
  if (result && typeof result === 'object') {
    const r = result as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    let used = 200;
    for (const [k, v] of Object.entries(r)) {
      const piece = JSON.stringify(v) ?? '';
      if (Array.isArray(v) && used + piece.length > maxChars) {
        out[k] = capToolResult(v, Math.max(1500, maxChars - used));
        used = maxChars;
      } else if (used + piece.length > maxChars) {
        out[k] = typeof v === 'string' ? `${v.slice(0, 600)}…` : '[omitted: too large]';
      } else {
        out[k] = v;
        used += piece.length;
      }
    }
    return { ...out, truncated: true, hint: 'Result too large; some fields were shortened or omitted.' };
  }
  return { preview: text.slice(0, maxChars), truncated: true, totalChars: text.length };
}

/** Approximate tokens (4 chars each) used by a message list. */
export function estimateTokens(messages: { content: string }[]): number {
  return Math.ceil(messages.reduce((n, m) => n + m.content.length, 0) / 4);
}

/**
 * Fit conversation history into a token budget: always keep the newest turns,
 * drop the oldest, and say how many were dropped so the model knows.
 */
export function fitHistory<T extends { role: string; content: string }>(
  messages: T[],
  budgetTokens = 24_000,
  perMessageCap = 6_000,
): { messages: T[]; dropped: number } {
  const clipped = messages.map((m) => (m.content.length > perMessageCap ? { ...m, content: `${m.content.slice(0, perMessageCap)}… [clipped]` } : m));
  const kept: T[] = [];
  let used = 0;
  for (let i = clipped.length - 1; i >= 0; i--) {
    const cost = Math.ceil(clipped[i].content.length / 4);
    if (kept.length > 0 && used + cost > budgetTokens) break;
    kept.unshift(clipped[i]);
    used += cost;
  }
  // a conversation must open with a user turn
  while (kept.length > 1 && kept[0].role !== 'user') kept.shift();
  return { messages: kept, dropped: clipped.length - kept.length };
}
