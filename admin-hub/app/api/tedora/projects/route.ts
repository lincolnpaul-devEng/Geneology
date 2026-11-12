import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createProject, listProjects, updateProject } from '@/lib/tedora-contributions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await listProjects();
  return NextResponse.json(result, { status: result.ok || !result.configured ? 200 : 502 });
}

const CreateBody = z.object({
  name: z.string().min(1),
  slug: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  let body: z.infer<typeof CreateBody>;
  try {
    body = CreateBody.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 400 });
  }
  const result = await createProject(body.name, body.slug);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

const PatchBody = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).optional(),
  slug: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  let body: z.infer<typeof PatchBody>;
  try {
    body = PatchBody.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 400 });
  }
  const { id, ...patch } = body;
  const result = await updateProject(id, patch);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
