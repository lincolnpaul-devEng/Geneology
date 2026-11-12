import { NextResponse } from 'next/server';
import { dataStore } from '@/lib/data-store';
import {
  audienceGrowth,
  audienceTotal,
  buildSocialDashboard,
  dmGrowth,
  monthlyAudienceGrowthPct,
  syncFromZernioConfig,
  totalDms,
} from '@/lib/social';
import { buildEmailList } from '@/lib/email-list';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = dataStore();
  // Every read captures today's follower counts from the Zernio config, so
  // growth history accrues for real just by using the dashboard.
  await syncFromZernioConfig(db);
  return NextResponse.json({
    ...(await buildSocialDashboard(db)),
    emailList: await buildEmailList(db),
    totalDms: await totalDms(db),
    audienceTotal: await audienceTotal(db),
    audienceGrowth: audienceGrowth(db), // { d7, d30, d60, allTime }
    dmGrowth: dmGrowth(db), // { d7, d30, d60, allTime }
    monthlyGrowthPct: monthlyAudienceGrowthPct(db), // back-compat
  });
}
