import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ tools: await dataStore().tools.all() });
}
