import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchStudents, updateStudent } from '@/lib/connectors/patriarch';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('q') ?? undefined;
    const verifiedOnly = searchParams.get('verified') === 'true';
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;

    const students = await fetchStudents({ search, verifiedOnly, limit });
    return NextResponse.json({ ok: true, students });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}

const UpdateSchema = z.object({
  id: z.string().min(1),
  isVerifiedStudent: z.boolean().optional(),
  campusMeritPoints: z.number().optional(),
  behavioralTrustScore: z.number().min(0).max(100).optional(),
  statusNote: z.string().optional(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = UpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid parameters', details: parsed.error.format() }, { status: 400 });
    }

    const { id, ...updates } = parsed.data;
    const res = await updateStudent(id, updates);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}
