import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import { platformDetail, syncFromZernioConfig } from '@/lib/social';
import { SocialPlatformSchema, type SocialPlatform } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { platform: string } }) {
  const db = dataStore();
  await syncFromZernioConfig(db);
  if (!SocialPlatformSchema.safeParse(params.platform).success) {
    return NextResponse.json({ error: `unknown platform: ${params.platform}` }, { status: 404 });
  }
  const detail = await platformDetail(db, params.platform as SocialPlatform);
  // Known platform, no account yet: an honest empty state, not an error.
  if (!detail) {
    return NextResponse.json({ platform: params.platform, account: null, followers: null, growth: null, snapshots: [] });
  }
  return NextResponse.json({ platform: params.platform, ...detail });
}
