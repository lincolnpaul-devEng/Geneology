/**
 * Client helpers for the live agent chat stream (NDJSON from
 * POST /api/agents/:id/chat with `stream: true`). Each line is a step event;
 * the last line is `done` (with the normal chat result) or `error`.
 */

export type LiveStep = {
  id: string;
  kind: 'status' | 'route' | 'tool';
  label: string;
  state: 'running' | 'done' | 'error';
  detail?: string;
  startedAt: number;
  ms?: number;
};

export type StreamEvent = { type: string; [k: string]: unknown };

function short(v: unknown, max = 90): string {
  let t: string;
  try {
    t = typeof v === 'string' ? v : JSON.stringify(v);
  } catch {
    t = String(v);
  }
  t = (t ?? '').replace(/\s+/g, ' ');
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Fold one stream event into the running step list (pure). */
export function applyStepEvent(steps: LiveStep[], ev: StreamEvent): LiveStep[] {
  const at = typeof ev.at === 'number' ? ev.at : Date.now();
  const settle = (list: LiveStep[]) =>
    list.map((s) => (s.kind === 'status' && s.state === 'running' ? { ...s, state: 'done' as const } : s));
  switch (ev.type) {
    case 'status':
      return [...settle(steps), { id: `s-${steps.length}`, kind: 'status', label: String(ev.label ?? ''), state: 'running', startedAt: at }];
    case 'pass':
      return [
        ...settle(steps),
        { id: `p-${steps.length}`, kind: 'status', label: `Pass ${String(ev.n)}: ${String(ev.reason)}`, state: 'running', startedAt: at },
      ];
    case 'policy':
      return [
        ...settle(steps),
        {
          id: `x-${steps.length}`,
          kind: 'status',
          label: ev.decision === 'needs_approval' ? `Waiting for approval: ${String(ev.tool)}` : ev.decision === 'invalid' ? `Fixing arguments: ${String(ev.tool)}` : `Blocked by policy: ${String(ev.tool)}`,
          detail: String(ev.reason ?? ''),
          state: ev.decision === 'invalid' ? 'done' : 'error',
          startedAt: at,
        },
      ];
    case 'route':
      return [
        ...settle(steps),
        { id: `r-${steps.length}`, kind: 'route', label: `Routed to ${String(ev.agentId)}`, state: 'done', startedAt: at },
      ];
    case 'tool_start':
      return [
        ...settle(steps),
        {
          id: String(ev.callId),
          kind: 'tool',
          label: `Running ${String(ev.name)}`,
          detail: short(ev.args),
          state: 'running',
          startedAt: at,
        },
      ];
    case 'tool_end':
      return steps.map((s) =>
        s.id === String(ev.callId)
          ? {
              ...s,
              state: ev.ok === false ? 'error' : 'done',
              label: `${ev.ok === false ? 'Failed' : 'Ran'} ${String(ev.name)}`,
              detail: short(ev.result),
              ms: typeof ev.ms === 'number' ? ev.ms : undefined,
            }
          : s,
      );
    default:
      return steps;
  }
}

/** Turn an HTTP failure into something the operator can act on (expired session, blocked origin, etc.). */
export async function explainHttpFailure(res: Response): Promise<string> {
  let detail = '';
  try {
    const j = (await res.clone().json()) as { error?: unknown };
    if (j?.error) detail = String(j.error);
  } catch {
    /* body was not JSON */
  }
  if (res.status === 401) return 'Your session expired or you are signed out. Reload the page and sign in again.';
  if (res.status === 403) return `The request was refused${detail ? ` (${detail})` : ''}. Open the dashboard from its own address and try again.`;
  if (res.status === 413) return 'That message plus its context is too large. Start a new chat or shorten the message.';
  if (res.status === 429) return 'Too many requests right now. Wait a moment and try again.';
  if (res.status >= 500) return `The server hit an error${detail ? `: ${detail}` : ''}. Try again; if it repeats, check the server log.`;
  return detail || `Request failed (${res.status}).`;
}

/** Read an NDJSON response, calling onEvent per line. Resolves with the `done` result. */
export async function readChatStream<T = unknown>(
  res: Response,
  onEvent: (ev: StreamEvent) => void,
): Promise<T> {
  if (!res.ok) throw new Error(await explainHttpFailure(res));
  if (!res.body) throw new Error('No response stream');
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let result: T | undefined;
  const handle = (line: string) => {
    if (!line.trim()) return;
    let ev: StreamEvent;
    try {
      ev = JSON.parse(line) as StreamEvent;
    } catch {
      return;
    }
    if (ev.type === 'done') result = ev.result as T;
    else if (ev.type === 'error') throw new Error(String(ev.error ?? 'chat failed'));
    else onEvent(ev);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: !done });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      handle(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
    if (done) break;
  }
  handle(buf);
  if (result === undefined) throw new Error('The agent stopped before finishing. Please retry.');
  return result;
}
