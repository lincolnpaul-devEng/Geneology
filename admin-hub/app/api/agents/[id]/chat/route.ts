import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { realAgents } from '@/lib/agents/real';
import { chatWithAgent } from '@/lib/agents/chat';
import { routeConductorMessage } from '@/lib/agents/conductor';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs'; // better-sqlite3 is native — keep off the edge runtime

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const isConductor = params.id === 'conductor';
  if (!isConductor && !realAgents.some((a) => a.id === params.id)) {
    return NextResponse.json({ error: `unknown agent: ${params.id}` }, { status: 404 });
  }

  try {
    const db = dataStore();
    const targetId = isConductor ? 'conductor' : params.id;
    const messages = await db.agentMessages.byAgent(targetId);
    return NextResponse.json({ messages: messages.slice(-50) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  let message = '';
  let screenContext: string | undefined;
  let history: { role: 'user' | 'assistant'; content: string }[] | undefined;
  let deepSearch: boolean | undefined;
  let model: string | undefined;
  let approveActions = false;
  let stream = (req.headers.get('accept') ?? '').includes('application/x-ndjson');
  try {
    const body = (await req.json()) as {
      message?: unknown;
      context?: unknown;
      history?: unknown;
      deepSearch?: unknown;
      model?: unknown;
      stream?: unknown;
      approve?: unknown;
    };
    message = typeof body.message === 'string' ? body.message.trim() : '';
    screenContext = typeof body.context === 'string' && body.context.trim() ? body.context.slice(0, 4000) : undefined;
    deepSearch = Boolean(body.deepSearch);
    if (body.stream === true) stream = true;
    approveActions = body.approve === true;
    model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : undefined;
    if (Array.isArray(body.history)) {
      history = body.history
        .filter((h): h is { role: 'user' | 'assistant'; content: string } =>
          Boolean(h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string'),
        )
        .slice(-12);
    }
  } catch {
    // fall through to the empty-message rejection
  }
  if (!message) {
    return NextResponse.json({ error: 'message is required' }, { status: 400 });
  }

  // Resolve the target up front so a genuinely-unknown agent is a 404, while a
  // downstream failure (gateway error, Zod throw, …) surfaces honestly as a 500
  // instead of masquerading as "unknown agent".
  const isConductor = params.id === 'conductor';
  if (!isConductor && !realAgents.some((a) => a.id === params.id)) {
    return NextResponse.json({ error: `unknown agent: ${params.id}` }, { status: 404 });
  }

  if (stream) {
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (obj: unknown) => {
          try {
            controller.enqueue(enc.encode(JSON.stringify(obj) + '\n'));
          } catch {
            /* client went away */
          }
        };
        const opts = { screenContext, sessionHistory: history, deepSearch, model, approveActions, onEvent: send };
        try {
          const result = isConductor
            ? await routeConductorMessage(dataStore(), realAgents, message, opts)
            : await chatWithAgent(dataStore(), realAgents, params.id, message, opts);
          send({ type: 'done', result });
        } catch (err) {
          send({ type: 'error', error: err instanceof Error ? err.message : String(err) });
        } finally {
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
    });
    return new Response(body, {
      headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' },
    });
  }

  try {
    const result = isConductor
      ? await routeConductorMessage(dataStore(), realAgents, message, {
          screenContext,
          sessionHistory: history,
          deepSearch,
          model,
          approveActions,
        })
      : await chatWithAgent(dataStore(), realAgents, params.id, message, {
          screenContext,
          sessionHistory: history,
          deepSearch,
          model,
          approveActions,
        });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
