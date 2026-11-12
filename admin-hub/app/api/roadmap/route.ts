import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { groupRoadmapByQuarter } from '@/lib/roadmap';

export const dynamic = 'force-dynamic';

export async function GET() {
  const items = await dataStore().roadmap.all();
  return NextResponse.json({ quarters: groupRoadmapByQuarter(items) });
}
