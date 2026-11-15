import {
  fetchEscrowOrders,
  fetchMarketItems,
  fetchNotifications,
  fetchPatriarchOverview,
  fetchServers,
  fetchStudents,
} from '@/lib/connectors/patriarch';
import { PatriarchDashboard } from '@/components/patriarch/PatriarchDashboard';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Patriarch App Management · FounderOS',
  description: 'Manage student profiles, SafeTrade escrow transactions, campus marketplace, and announcements.',
};

export default async function PatriarchPage() {
  try {
    const [overview, students, escrows, market, servers, notifications] = await Promise.all([
      fetchPatriarchOverview().catch(() => ({
        totalStudents: 0,
        verifiedStudents: 0,
        verificationRate: 0,
        totalEscrowOrders: 0,
        openEscrowOrders: 0,
        totalEscrowVolumeKes: 0,
        totalMarketItems: 0,
        totalServers: 0,
        totalNotifications: 0,
        recentStudents: [],
        recentEscrows: [],
      })),
      fetchStudents({ limit: 50 }).catch(() => []),
      fetchEscrowOrders({ limit: 50 }).catch(() => []),
      fetchMarketItems({ limit: 50 }).catch(() => []),
      fetchServers(50).catch(() => []),
      fetchNotifications(50).catch(() => []),
    ]);

    return (
      <PatriarchDashboard
        initialOverview={overview}
        initialStudents={students}
        initialEscrows={escrows}
        initialMarket={market}
        initialServers={servers}
        initialNotifications={notifications}
      />
    );
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return (
      <div className="p-8 text-center bg-os-surface border border-os-border rounded-lg-t">
        <h2 className="text-[16px] font-medium text-os-text mb-2">Unable to load Patriarch app data</h2>
        <p className="text-[12.5px] text-os-err mb-3">{error}</p>
        <p className="text-[12px] text-os-muted">Ensure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.</p>
      </div>
    );
  }
}
