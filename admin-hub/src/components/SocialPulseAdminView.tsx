import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

interface SocialPulseAdminViewProps {
  showToast: (text: string, type?: 'success' | 'error') => void;
}

type SubTab = 'overview' | 'users' | 'subscriptions' | 'analytics' | 'renders' | 'support' | 'system' | 'marketing';

export function SocialPulseAdminView({ showToast }: SocialPulseAdminViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>({});

  useEffect(() => {
    fetchStats();
  }, [activeSubTab]);

  const fetchStats = async () => {
    setLoading(true);
    try {
      // Fetch overview stats
      const { data: profiles } = await supabase.from('profiles').select('id, name, email, subscription_tier, created_at');
      const { data: subscriptions } = await supabase.from('subscriptions').select('*');
      const { data: transactions } = await supabase.from('transactions').select('*');
      const { data: renderJobs } = await supabase.from('render_jobs').select('*');
      const { data: sessions } = await supabase.from('user_sessions').select('*');

      setStats({
        totalUsers: profiles?.length || 0,
        activeSubscriptions: subscriptions?.filter(s => s.status === 'active').length || 0,
        totalRevenue: transactions?.reduce((sum, t) => sum + (t.type === 'payment' ? Number(t.amount) : 0), 0) || 0,
        totalRenders: renderJobs?.length || 0,
        completedRenders: renderJobs?.filter(r => r.status === 'completed').length || 0,
        failedRenders: renderJobs?.filter(r => r.status === 'failed').length || 0,
        totalSessions: sessions?.length || 0,
        avgSessionTime: sessions?.length 
          ? Math.round(sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / sessions.length)
          : 0,
        profiles: profiles || [],
        subscriptions: subscriptions || [],
        transactions: transactions || [],
        renderJobs: renderJobs || [],
      });
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
    setLoading(false);
  };

  const subTabs: { id: SubTab; label: string }[] = [
    { id: 'overview', label: 'OVERVIEW' },
    { id: 'users', label: 'USERS' },
    { id: 'subscriptions', label: 'SUBSCRIPTIONS' },
    { id: 'analytics', label: 'ANALYTICS' },
    { id: 'renders', label: 'RENDERS' },
    { id: 'support', label: 'SUPPORT' },
    { id: 'system', label: 'SYSTEM' },
    { id: 'marketing', label: 'MARKETING' },
  ];

  return (
    <div className="flex flex-col h-full bg-base text-text overflow-hidden">
      {/* Header */}
      <div className="h-7 bg-[#0a0a1a] border-b border-indigo-900/30 flex items-center px-3 flex-shrink-0">
        <div className="bg-indigo-500 text-white font-bold px-3 h-full flex items-center text-[9px] tracking-[0.2em] flex-shrink-0 z-10">SP</div>
        <div className="flex whitespace-nowrap pl-4" style={{ animation: 'ticker 40s linear infinite' }}>
          <span className="text-indigo-400 text-[10px] px-6">SOCIALPULSE ADMIN v1.0</span>
          <span className="text-indigo-700">◆</span>
          <span className="text-indigo-400 text-[10px] px-6">USERS: <span className="text-white">{stats.totalUsers || 0}</span></span>
          <span className="text-indigo-700">◆</span>
          <span className="text-indigo-400 text-[10px] px-6">REVENUE: <span className="text-green">KES {stats.totalRevenue?.toLocaleString() || 0}</span></span>
          <span className="text-indigo-700">◆</span>
          <span className="text-indigo-400 text-[10px] px-6">RENDERS: <span className="text-white">{stats.totalRenders || 0}</span></span>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-border bg-panel flex-shrink-0 overflow-x-auto">
        {subTabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveSubTab(tab.id)}
            className={`px-2.5 py-1 text-[8px] font-bold tracking-[0.1em] border rounded-sm transition-all whitespace-nowrap ${activeSubTab === tab.id ? 'border-indigo text-indigo bg-indigo/10' : 'border-border text-textDim hover:border-border-bright'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-textDim text-[10px] uppercase tracking-[0.3em] animate-pulse">[ LOADING... ]</div>
          </div>
        ) : (
          <>
            {activeSubTab === 'overview' && <OverviewModule stats={stats} />}
            {activeSubTab === 'users' && <UsersModule profiles={stats.profiles || []} showToast={showToast} onRefresh={fetchStats} />}
            {activeSubTab === 'subscriptions' && <SubscriptionsModule subscriptions={stats.subscriptions || []} showToast={showToast} />}
            {activeSubTab === 'analytics' && <AnalyticsModule stats={stats} />}
            {activeSubTab === 'renders' && <RendersModule renderJobs={stats.renderJobs || []} />}
            {activeSubTab === 'support' && <SupportModule showToast={showToast} />}
            {activeSubTab === 'system' && <SystemModule stats={stats} />}
            {activeSubTab === 'marketing' && <MarketingModule showToast={showToast} />}
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================
// OVERVIEW MODULE
// ============================================================
function OverviewModule({ stats }: { stats: any }) {
  const fmt = (val: number) => {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${(val / 1000).toFixed(0)}K`;
    return val.toString();
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">SocialPulse Overview</h2>
      
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'TOTAL USERS', value: stats.totalUsers || 0, color: 'text-indigo' },
          { label: 'ACTIVE SUBSCRIPTIONS', value: stats.activeSubscriptions || 0, color: 'text-green' },
          { label: 'TOTAL REVENUE', value: `KES ${fmt(stats.totalRevenue || 0)}`, color: 'text-amber' },
          { label: 'TOTAL RENDERS', value: stats.totalRenders || 0, color: 'text-cyan' },
        ].map((kpi, i) => (
          <div key={i} className="border border-border bg-panel p-3">
            <div className="text-[7px] text-textDim tracking-[0.2em] mb-1">{kpi.label}</div>
            <div className={`text-xl font-black ${kpi.color}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'COMPLETED RENDERS', value: stats.completedRenders || 0, color: 'text-green' },
          { label: 'FAILED RENDERS', value: stats.failedRenders || 0, color: 'text-red' },
          { label: 'TOTAL SESSIONS', value: stats.totalSessions || 0, color: 'text-purple' },
          { label: 'AVG SESSION', value: `${Math.floor((stats.avgSessionTime || 0) / 60)}m ${(stats.avgSessionTime || 0) % 60}s`, color: 'text-cyan' },
        ].map((kpi, i) => (
          <div key={i} className="border border-border bg-panel p-3">
            <div className="text-[7px] text-textDim tracking-[0.2em] mb-1">{kpi.label}</div>
            <div className={`text-lg font-bold ${kpi.color}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Recent Users */}
      <div className="border border-border bg-panel">
        <div className="p-2 border-b border-border bg-[#0d0d0d]">
          <h3 className="text-[9px] font-bold text-indigo tracking-[0.15em]">▸ RECENT USERS</h3>
        </div>
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[7px] tracking-[0.1em] text-textDim bg-[#0d0d0d]">
              <th className="p-2">NAME</th>
              <th className="p-2">EMAIL</th>
              <th className="p-2">PLAN</th>
              <th className="p-2 text-right">JOINED</th>
            </tr>
          </thead>
          <tbody>
            {(stats.profiles || []).slice(0, 5).map((user: any) => (
              <tr key={user.id} className="border-b border-border hover:bg-indigo/[0.02]">
                <td className="p-2 text-[10px] text-cyan font-bold">{user.name || '—'}</td>
                <td className="p-2 text-[10px] text-textDim">{user.email}</td>
                <td className="p-2"><span className="text-[8px] font-bold px-1.5 py-0.5 border border-indigo/30 text-indigo bg-indigo/10 rounded-sm">{user.subscription_tier || 'Free'}</span></td>
                <td className="p-2 text-[9px] text-right text-textDim">{new Date(user.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
            {(!stats.profiles || stats.profiles.length === 0) && (
              <tr><td colSpan={4} className="p-6 text-center text-textDark text-[9px]">NO USERS YET</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// USERS MODULE
// ============================================================
function UsersModule({ profiles, showToast, onRefresh }: { profiles: any[]; showToast: (t: string, type?: 'success' | 'error') => void; onRefresh: () => void }) {
  const [search, setSearch] = useState('');

  const filtered = profiles.filter(p => 
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase())
  );

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Delete this user permanently?')) return;
    const { error } = await supabase.from('profiles').delete().eq('id', userId);
    if (!error) {
      showToast('User deleted', 'success');
      onRefresh();
    } else {
      showToast('Failed to delete user', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-text tracking-tight">User Management</h2>
        <input type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search users..." className="bg-base border border-border text-text text-[10px] px-2 py-1 outline-none focus:border-indigo w-48" />
      </div>

      <div className="border border-border bg-panel">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[7px] tracking-[0.1em] text-textDim bg-[#0d0d0d]">
              <th className="p-2">NAME</th>
              <th className="p-2">EMAIL</th>
              <th className="p-2">PLAN</th>
              <th className="p-2">CREDITS</th>
              <th className="p-2 text-right">JOINED</th>
              <th className="p-2 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((user: any) => (
              <tr key={user.id} className="border-b border-border hover:bg-indigo/[0.02]">
                <td className="p-2 text-[10px] text-cyan font-bold">{user.name || '—'}</td>
                <td className="p-2 text-[10px] text-textDim">{user.email}</td>
                <td className="p-2"><span className="text-[8px] font-bold px-1.5 py-0.5 border border-indigo/30 text-indigo bg-indigo/10 rounded-sm">{user.subscription_tier || 'Free'}</span></td>
                <td className="p-2 text-[10px]">{user.credits || 0}</td>
                <td className="p-2 text-[9px] text-right text-textDim">{new Date(user.created_at).toLocaleDateString()}</td>
                <td className="p-2 text-right">
                  <button onClick={() => handleDeleteUser(user.id)} className="text-[8px] text-red hover:text-red-400 font-bold">✕ DELETE</button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-textDark text-[9px]">NO USERS FOUND</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// SUBSCRIPTIONS MODULE
// ============================================================
function SubscriptionsModule({ subscriptions }: { subscriptions: any[]; showToast: (t: string, type?: 'success' | 'error') => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">Subscription Management</h2>
      
      <div className="border border-border bg-panel">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[7px] tracking-[0.1em] text-textDim bg-[#0d0d0d]">
              <th className="p-2">USER</th>
              <th className="p-2">PLAN</th>
              <th className="p-2">STATUS</th>
              <th className="p-2 text-right">STARTED</th>
              <th className="p-2 text-right">EXPIRES</th>
            </tr>
          </thead>
          <tbody>
            {subscriptions.map((sub: any) => (
              <tr key={sub.id} className="border-b border-border hover:bg-indigo/[0.02]">
                <td className="p-2 text-[10px] text-cyan font-bold">{sub.user_id?.substring(0, 8)}...</td>
                <td className="p-2 text-[10px]">{sub.plan_id?.substring(0, 8)}...</td>
                <td className="p-2">
                  <span className={`text-[8px] font-bold px-1.5 py-0.5 border rounded-sm ${sub.status === 'active' ? 'text-green border-green/30 bg-green/10' : 'text-amber border-amber/30 bg-amber/10'}`}>
                    {sub.status?.toUpperCase()}
                  </span>
                </td>
                <td className="p-2 text-[9px] text-right text-textDim">{new Date(sub.started_at).toLocaleDateString()}</td>
                <td className="p-2 text-[9px] text-right text-textDim">{sub.expires_at ? new Date(sub.expires_at).toLocaleDateString() : '—'}</td>
              </tr>
            ))}
            {subscriptions.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-textDark text-[9px]">NO SUBSCRIPTIONS YET</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// ANALYTICS MODULE
// ============================================================
function AnalyticsModule({ stats }: { stats: any }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">Usage Analytics</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="border border-border bg-panel p-4 text-center">
          <div className="text-2xl font-black text-indigo">{stats.totalUsers || 0}</div>
          <div className="text-[8px] text-textDim tracking-[0.1em] mt-1">TOTAL USERS</div>
        </div>
        <div className="border border-border bg-panel p-4 text-center">
          <div className="text-2xl font-black text-green">{stats.activeSubscriptions || 0}</div>
          <div className="text-[8px] text-textDim tracking-[0.1em] mt-1">PAID USERS</div>
        </div>
        <div className="border border-border bg-panel p-4 text-center">
          <div className="text-2xl font-black text-amber">KES {stats.totalRevenue?.toLocaleString() || 0}</div>
          <div className="text-[8px] text-textDim tracking-[0.1em] mt-1">TOTAL REVENUE</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// RENDERS MODULE
// ============================================================
function RendersModule({ renderJobs }: { renderJobs: any[] }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">Render Jobs</h2>
      <div className="border border-border bg-panel">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[7px] tracking-[0.1em] text-textDim bg-[#0d0d0d]">
              <th className="p-2">ID</th>
              <th className="p-2">TYPE</th>
              <th className="p-2">STATUS</th>
              <th className="p-2 text-right">CREATED</th>
            </tr>
          </thead>
          <tbody>
            {renderJobs.slice(0, 20).map((job: any) => (
              <tr key={job.id} className="border-b border-border">
                <td className="p-2 text-[9px] font-mono">{job.id?.substring(0, 8)}...</td>
                <td className="p-2 text-[10px]">{job.type}</td>
                <td className="p-2">
                  <span className={`text-[8px] font-bold px-1.5 py-0.5 border rounded-sm ${job.status === 'completed' ? 'text-green border-green/30 bg-green/10' : job.status === 'failed' ? 'text-red border-red/30 bg-red/10' : 'text-amber border-amber/30 bg-amber/10'}`}>
                    {job.status?.toUpperCase()}
                  </span>
                </td>
                <td className="p-2 text-[9px] text-right text-textDim">{new Date(job.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
            {renderJobs.length === 0 && (
              <tr><td colSpan={4} className="p-6 text-center text-textDark text-[9px]">NO RENDER JOBS</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// SUPPORT MODULE
// ============================================================
function SupportModule({ showToast: _showToast }: { showToast: (t: string, type?: 'success' | 'error') => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">Support Tickets</h2>
      <div className="border border-border bg-panel p-8 text-center text-textDark text-[10px]">
        NO SUPPORT TICKETS YET
      </div>
    </div>
  );
}

// ============================================================
// SYSTEM MODULE
// ============================================================
function SystemModule({ stats: _stats }: { stats: any }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">System Health</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="border border-border bg-panel p-4 text-center">
          <div className="text-2xl font-black text-green">●</div>
          <div className="text-[8px] text-textDim tracking-[0.1em] mt-1">DATABASE</div>
        </div>
        <div className="border border-border bg-panel p-4 text-center">
          <div className="text-2xl font-black text-green">●</div>
          <div className="text-[8px] text-textDim tracking-[0.1em] mt-1">STORAGE</div>
        </div>
        <div className="border border-border bg-panel p-4 text-center">
          <div className="text-2xl font-black text-green">●</div>
          <div className="text-[8px] text-textDim tracking-[0.1em] mt-1">API</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// MARKETING MODULE
// ============================================================
function MarketingModule({ showToast: _showToast }: { showToast: (t: string, type?: 'success' | 'error') => void }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-text tracking-tight">Marketing & Growth</h2>
      <div className="border border-border bg-panel p-8 text-center text-textDark text-[10px]">
        NO CAMPAIGNS YET
      </div>
    </div>
  );
}
