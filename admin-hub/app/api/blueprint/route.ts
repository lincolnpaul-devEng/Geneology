import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { compileBlueprint } from '@/lib/blueprint/compile';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const graph = await compileBlueprint(dataStore());
  return NextResponse.json({ ok: true, graph });
}
