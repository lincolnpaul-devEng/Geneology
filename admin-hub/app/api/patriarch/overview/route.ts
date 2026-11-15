import { NextResponse } from 'next/server';
import { fetchPatriarchOverview } from '@/lib/connectors/patriarch';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const overview = await fetchPatriarchOverview();
    return NextResponse.json({ ok: true, overview });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
}
