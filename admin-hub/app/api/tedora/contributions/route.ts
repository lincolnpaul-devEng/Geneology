import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  deleteContribution,
  listContributions,
  upsertContribution,
} from '@/lib/tedora-contributions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const projectId = new URL(req.url).searchParams.get('projectId') || '';
  const result = await listContributions(projectId);
  return NextResponse.json(result, { status: result.ok || !result.configured ? 200 : 502 });
}

const UpsertBody = z.object({
  projectId: z.string().uuid(),
  day: z.string().min(8),
  count: z.number().int().min(0),
  note: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  let body: z.infer<typeof UpsertBody>;
  try {
    body = UpsertBody.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 400 });
  }
  const result = await upsertContribution(body);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!id) return NextResponse.json({ ok: false, error: 'id required' }, { status: 400 });
  const result = await deleteContribution(id);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
