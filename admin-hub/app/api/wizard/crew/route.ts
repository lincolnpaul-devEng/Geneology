import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { buildCrew } from '@/lib/wizard/crew';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ ok: true, crew: await buildCrew(dataStore()) });
}
