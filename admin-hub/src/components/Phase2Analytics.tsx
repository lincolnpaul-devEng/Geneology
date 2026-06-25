import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

interface Phase2Props {
  showToast: (text: string, type?: 'success' | 'error') => void;
}

export function Phase2Dashboard({ showToast: _showToast }: Phase2Props) {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any>({});

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      // Revenue by month
      const { data: transactions } = await supabase
        .from('transactions')
        .select('*')
        .eq('type', 'payment')
        .eq('status', 'completed');

      // User growth
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, created_at, subscription_tier');

      // Session stats
      const { data: sessions } = await supabase
        .from('user_sessions')
        .select('*');

      // Render stats
      const { data: renders } = await supabase
        .from('render_jobs')
        .select('*');

      // API costs
      const { data: apiUsage } = await supabase
        .from('api_usage')
        .select('*');

      // Process revenue by month
      const revenueByMonth: Record<string, number> = {};
      (transactions || []).forEach((t: any) => {
        const month = new Date(t.created_at).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        revenueByMonth[month] = (revenueByMonth[month] || 0) + Number(t.amount);
      });

      // Process user growth by month
      const usersByMonth: Record<string, number> = {};
      (profiles || []).forEach((p: any) => {
        const month = new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        usersByMonth[month] = (usersByMonth[month] || 0) + 1;
      });

      // Process plan distribution
      const planDistribution: Record<string, number> = {};
      (profiles || []).forEach((p: any) => {
        const plan = p.subscription_tier || 'Free Plan';
        planDistribution[plan] = (planDistribution[plan] || 0) + 1;
      });

      // Total API costs
      const totalApiCost = (apiUsage || []).reduce((sum: number, u: any) => sum + (u.cost_usd || 0), 0);

      // Avg session duration
      const avgSessionTime = sessions?.length
        ? Math.round(sessions.reduce((sum: number, s: any) => sum + (s.duration_seconds || 0), 0) / sessions.length)
        : 0;

      // Render success rate
      const completedRenders = (renders || []).filter((r: any) => r.status === 'completed').length;
      const renderSuccessRate = renders?.length ? Math.round((completedRenders / renders.length) * 100) : 0;

      setAnalytics({
        revenueByMonth,
        usersByMonth,
        planDistribution,
        totalApiCost,
        avgSessionTime,
        renderSuccessRate,
        totalTransactions: transactions?.length || 0,
        totalUsers: profiles?.length || 0,
        totalSessions: sessions?.length || 0,
        totalRenders: renders?.length || 0,
      });
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    }
    setLoading(false);
  };

  if (loading) return <div className="p-4 text-textDim text-[10px] animate-pulse">LOADING ANALYTICS...</div>;

  return (
    <div className="space-y-6 p-4">
      <h2 className="text-lg font-bold text-text">Phase 2: Analytics & Revenue</h2>

      {/* Revenue Overview */}
      <div className="border border-border bg-panel p-4">
        <h3 className="text-[10px] font-bold text-amber tracking-[0.15em] mb-3">▸ REVENUE OVERVIEW</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="text-center">
            <div className="text-2xl font-black text-green">KES {analytics.totalRevenue?.toLocaleString() || 0}</div>
            <div className="text-[8px] text-textDim">TOTAL REVENUE</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black text-indigo">{analytics.totalTransactions || 0}</div>
            <div className="text-[8px] text-textDim">TRANSACTIONS</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black text-cyan">${analytics.totalApiCost?.toFixed(2) || '0.00'}</div>
            <div className="text-[8px] text-textDim">API COSTS</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black text-amber">KES {((analytics.totalRevenue || 0) - (analytics.totalApiCost || 0) * 130).toLocaleString()}</div>
            <div className="text-[8px] text-textDim">EST. PROFIT</div>
          </div>
        </div>
      </div>

      {/* User Growth */}
      <div className="border border-border bg-panel p-4">
        <h3 className="text-[10px] font-bold text-indigo tracking-[0.15em] mb-3">▸ USER GROWTH</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="text-center">
            <div className="text-2xl font-black text-white">{analytics.totalUsers || 0}</div>
            <div className="text-[8px] text-textDim">TOTAL USERS</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black text-green">{analytics.totalSessions || 0}</div>
            <div className="text-[8px] text-textDim">SESSIONS</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black text-cyan">{Math.floor((analytics.avgSessionTime || 0) / 60)}m {(analytics.avgSessionTime || 0) % 60}s</div>
            <div className="text-[8px] text-textDim">AVG SESSION</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black text-amber">{analytics.renderSuccessRate || 0}%</div>
            <div className="text-[8px] text-textDim">RENDER SUCCESS</div>
          </div>
        </div>
      </div>

      {/* Plan Distribution */}
      <div className="border border-border bg-panel p-4">
        <h3 className="text-[10px] font-bold text-green tracking-[0.15em] mb-3">▸ PLAN DISTRIBUTION</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(analytics.planDistribution || {}).map(([plan, count]: [string, any]) => (
            <div key={plan} className="border border-border bg-base p-3 text-center">
              <div className="text-lg font-black text-white">{count}</div>
              <div className="text-[8px] text-textDim">{plan.toUpperCase()}</div>
            </div>
          ))}
          {Object.keys(analytics.planDistribution || {}).length === 0 && (
            <div className="col-span-4 text-center text-textDark text-[10px] py-4">NO DATA YET</div>
          )}
        </div>
      </div>

      {/* Monthly Revenue Chart */}
      <div className="border border-border bg-panel p-4">
        <h3 className="text-[10px] font-bold text-amber tracking-[0.15em] mb-3">▸ MONTHLY REVENUE</h3>
        <div className="space-y-2">
          {Object.entries(analytics.revenueByMonth || {}).map(([month, revenue]: [string, any]) => (
            <div key={month} className="flex items-center gap-3">
              <div className="text-[9px] text-textDim w-16">{month}</div>
              <div className="flex-1 bg-base h-4 rounded overflow-hidden">
                <div className="bg-green h-full" style={{ width: `${Math.min(100, (Number(revenue) / Math.max(...Object.values(analytics.revenueByMonth || { '0': 1 }).map(Number), 1)) * 100)}%` }} />
              </div>
              <div className="text-[9px] text-green font-bold w-20 text-right">KES {revenue.toLocaleString()}</div>
            </div>
          ))}
          {Object.keys(analytics.revenueByMonth || {}).length === 0 && (
            <div className="text-center text-textDark text-[10px] py-4">NO REVENUE DATA YET</div>
          )}
        </div>
      </div>
    </div>
  );
}
