import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  EMAIL_RULE_CATEGORIES,
  EMAIL_RULE_SCOPES,
  EMAIL_RULE_STATUSES,
  createManualLearningRule,
  deleteLearningRule,
  getEmailLearningSnapshot,
  updateLearningRule,
} from '@/lib/email-learning';

export const dynamic = 'force-dynamic';

const CreateRuleSchema = z.object({
  ruleText: z.string().min(4).max(260),
  category: z.enum(EMAIL_RULE_CATEGORIES).optional(),
  scope: z.enum(EMAIL_RULE_SCOPES).optional(),
});

const PatchRuleSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(EMAIL_RULE_STATUSES).optional(),
  ruleText: z.string().min(4).max(260).optional(),
  category: z.enum(EMAIL_RULE_CATEGORIES).optional(),
  scope: z.enum(EMAIL_RULE_SCOPES).optional(),
});

export async function GET() {
  const snapshot = await getEmailLearningSnapshot();
  return NextResponse.json({ ok: true, ...snapshot });
}

export async function POST(request: Request) {
  const parsed = CreateRuleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const rule = await createManualLearningRule(parsed.data);
    return NextResponse.json({ ok: Boolean(rule), rule }, { status: rule ? 200 : 503 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}

export async function PATCH(request: Request) {
  const parsed = PatchRuleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const rule = await updateLearningRule(parsed.data);
    return NextResponse.json({ ok: Boolean(rule), rule }, { status: rule ? 200 : 404 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const queryId = Number.parseInt(url.searchParams.get('id') ?? '', 10);
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = Number.isFinite(queryId) && queryId > 0
    ? queryId
    : typeof body?.id === 'number' && body.id > 0
      ? body.id
      : 0;
  if (!id) {
    return NextResponse.json({ ok: false, error: 'Valid rule id required' }, { status: 400 });
  }
  try {
    await deleteLearningRule(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}
