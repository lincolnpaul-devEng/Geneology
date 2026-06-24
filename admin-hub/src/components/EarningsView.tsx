import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { TrendingUp, DollarSign, ArrowUpRight, ArrowDownRight, BarChart3 } from 'lucide-react';

interface EarningsData {
  totalRevenue: number;
  thisWeek: number;
  thisMonth: number;
  pending: number;
  completed: number;
  avgDealSize: number;
  growth: number;
  weeklyData: { label: string; revenue: number; deals: number }[];
  monthlyData: { label: string; revenue: number }[];
  recentTransactions: { client: string; amount: number; status: string; date: string }[];
}

export const EarningsView: React.FC = () => {
  const [data, setData] = useState<EarningsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartMode, setChartMode] = useState<'weekly' | 'monthly'>('weekly');

  useEffect(() => { fetchEarnings(); }, []);

  const fetchEarnings = async () => {
    setLoading(true);
    try {
      // Fetch all leads with budget data
      const { data: leads } = await supabase
        .from('tedora_leads')
        .select('id, client_name, budget_range, status, created_at, proposal_sent');

      const { data: proposals } = await supabase
        .from('tedora_proposals')
        .select('id, lead_id, total_amount, status, created_at');

      // Calculate earnings from real data
      const now = new Date();
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      let totalRevenue = 0;
      let thisWeek = 0;
      let thisMonth = 0;
      let pending = 0;
      let completed = 0;

      const weeklyMap: Record<string, { revenue: number; deals: number }> = {};
      const monthlyMap: Record<string, number> = {};
      const transactions: { client: string; amount: number; status: string; date: string }[] = [];

      // Process proposals for revenue
      (proposals || []).forEach((p: any) => {
        const amt = p.total_amount || 0;
        const date = new Date(p.created_at);
        totalRevenue += amt;

        if (date >= oneWeekAgo) thisWeek += amt;
        if (date >= oneMonthAgo) thisMonth += amt;
        if (p.status === 'signed' || p.status === 'completed') completed += amt;
        else pending += amt;

        const weekLabel = `${date.getMonth() + 1}/${date.getDate()}`;
        if (!weeklyMap[weekLabel]) weeklyMap[weekLabel] = { revenue: 0, deals: 0 };
        weeklyMap[weekLabel].revenue += amt;
        weeklyMap[weekLabel].deals++;

        const monthLabel = date.toLocaleDateString('en-US', { month: 'short' });
        monthlyMap[monthLabel] = (monthlyMap[monthLabel] || 0) + amt;

        if (amt > 0) {
          transactions.push({ client: p.lead_id, amount: amt, status: p.status, date: date.toLocaleDateString() });
        }
      });

      // Also count leads with budgets as potential revenue
      (leads || []).forEach((l: any) => {
        const budget = (l.budget_range || '').toLowerCase();
        const nums = budget.match(/\d+/g);
        if (nums && !transactions.find(t => t.client === l.id)) {
          const val = parseInt(nums[nums.length - 1]);
          const multiplier = budget.includes('m') ? 1000000 : budget.includes('k') ? 1000 : 1;
          if (val > 0 && val < 10000000) {
            transactions.push({ client: l.client_name, amount: val * multiplier, status: l.status, date: new Date(l.created_at).toLocaleDateString() });
          }
        }
      });

      const weeklyData = Object.entries(weeklyMap).map(([label, v]) => ({ label, ...v }));
      const monthlyData = Object.entries(monthlyMap).map(([label, revenue]) => ({ label, revenue }));

      const avgDealSize = proposals?.length ? Math.round(totalRevenue / proposals.length) : 0;
      const growth = weeklyData.length >= 2
        ? Math.round(((weeklyData[weeklyData.length - 1].revenue - weeklyData[0].revenue) / (weeklyData[0].revenue || 1)) * 100)
        : 0;

      setData({
        totalRevenue, thisWeek, thisMonth, pending, completed,
        avgDealSize, growth, weeklyData, monthlyData,
        recentTransactions: transactions.sort((a, b) => b.amount - a.amount).slice(0, 10)
      });
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  };

  if (loading) return <div className="flex items-center justify-center h-32 text-textDim text-[9px] tracking-[0.2em] animate-pulse">LOADING EARNINGS...</div>;
  if (!data) return <div className="text-textDark text-[10px] text-center py-8">NO DATA</div>;

  const fmt = (val: number) => {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${(val / 1000).toFixed(0)}K`;
    return val.toString();
  };

  const chartData = chartMode === 'weekly' ? data.weeklyData : data.monthlyData;
  const maxVal = Math.max(...chartData.map(d => 'revenue' in d ? d.revenue : (d as any).revenue), 1);
  const chartW = 480;
  const chartH = 180;
  const padL = 50;
  const padB = 30;
  const plotW = chartW - padL - 20;
  const plotH = chartH - padB - 10;

  const points = chartData.length > 0 ? chartData.map((d, i) => {
    const val = 'revenue' in d ? d.revenue : 0;
    const x = padL + (i / Math.max(chartData.length - 1, 1)) * plotW;
    const y = chartH - padB - (val / maxVal) * plotH;
    return { x, y, val };
  }) : [];

  const linePath = points.length > 0 ? points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ') : '';
  const areaPath = points.length > 0 ? linePath + ` L${points[points.length - 1].x},${chartH - padB} L${points[0].x},${chartH - padB} Z` : '';

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          { label: 'TOTAL REVENUE', value: `KES ${fmt(data.totalRevenue)}`, icon: DollarSign, color: 'text-green' },
          { label: 'THIS WEEK', value: `KES ${fmt(data.thisWeek)}`, icon: TrendingUp, color: 'text-cyan' },
          { label: 'THIS MONTH', value: `KES ${fmt(data.thisMonth)}`, icon: BarChart3, color: 'text-amber' },
          { label: 'GROWTH', value: `${data.growth > 0 ? '+' : ''}${data.growth}%`, icon: data.growth >= 0 ? ArrowUpRight : ArrowDownRight, color: data.growth >= 0 ? 'text-green' : 'text-red' },
        ].map((kpi, i) => (
          <div key={i} className="border border-border bg-panel p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[7px] text-textDim tracking-[0.2em]">{kpi.label}</span>
              <kpi.icon size={10} className={kpi.color} />
            </div>
            <div className={`text-[16px] font-bold ${kpi.color} leading-none`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Revenue Chart */}
      <div className="border border-border bg-panel p-3">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-[10px] font-bold text-amber tracking-[0.15em]">▸ REVENUE TREND</h3>
          <div className="flex gap-1">
            {(['weekly', 'monthly'] as const).map(m => (
              <button key={m} onClick={() => setChartMode(m)}
                className={`px-2 py-0.5 text-[7px] font-bold border rounded-sm ${chartMode === m ? 'border-amber text-amber bg-amber/10' : 'border-border text-textDim'}`}>
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <svg width="100%" viewBox={`0 0 ${chartW} ${chartH}`} className="overflow-visible">
          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map(pct => {
            const y = chartH - padB - pct * plotH;
            return (
              <g key={pct}>
                <line x1={padL} y1={y} x2={chartW - 10} y2={y} stroke="#2a2a2a" strokeWidth="0.5" />
                <text x={padL - 5} y={y + 3} fill="#666" fontSize="7" textAnchor="end" fontFamily="monospace">
                  {fmt(Math.round(pct * maxVal))}
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          <path d={areaPath} fill="url(#greenGrad)" opacity="0.3" />

          {/* Line */}
          <path d={linePath} fill="none" stroke="#00ff41" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          {/* Dots */}
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="3" fill="#00ff41" />
              <circle cx={p.x} cy={p.y} r="5" fill="none" stroke="#00ff41" strokeWidth="0.5" opacity="0.5" />
              {/* Tooltip on hover */}
              {p.val > 0 && (
                <g>
                  <rect x={p.x - 20} y={p.y - 18} width="40" height="12" fill="#111" stroke="#00ff41" strokeWidth="0.5" rx="2" />
                  <text x={p.x} y={p.y - 9} fill="#00ff41" fontSize="7" textAnchor="middle" fontFamily="monospace">
                    {fmt(p.val)}
                  </text>
                </g>
              )}
            </g>
          ))}

          {/* X-axis labels */}
          {chartData.map((d, i) => {
            const x = padL + (i / Math.max(chartData.length - 1, 1)) * plotW;
            return (
              <text key={i} x={x} y={chartH - 10} fill="#666" fontSize="7" textAnchor="middle" fontFamily="monospace">
                {d.label}
              </text>
            );
          })}

          {/* Gradient definition */}
          <defs>
            <linearGradient id="greenGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00ff41" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#00ff41" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        {/* Legend */}
        <div className="flex items-center gap-3 mt-2 pt-2 border-t border-border">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-green" />
            <span className="text-[7px] text-textDim tracking-[0.1em]">REVENUE</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-cyan" />
            <span className="text-[7px] text-textDim tracking-[0.1em]">DEALS</span>
          </div>
        </div>
      </div>

      {/* Secondary metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <div className="border border-border bg-panel p-3">
          <div className="text-[7px] text-textDim tracking-[0.2em] mb-1">PENDING</div>
          <div className="text-[14px] font-bold text-amber">KES {fmt(data.pending)}</div>
          <div className="text-[7px] text-textDark mt-1">Awaiting completion</div>
        </div>
        <div className="border border-border bg-panel p-3">
          <div className="text-[7px] text-textDim tracking-[0.2em] mb-1">COMPLETED</div>
          <div className="text-[14px] font-bold text-green">KES {fmt(data.completed)}</div>
          <div className="text-[7px] text-textDark mt-1">Confirmed revenue</div>
        </div>
        <div className="border border-border bg-panel p-3">
          <div className="text-[7px] text-textDim tracking-[0.2em] mb-1">AVG DEAL SIZE</div>
          <div className="text-[14px] font-bold text-cyan">KES {fmt(data.avgDealSize)}</div>
          <div className="text-[7px] text-textDark mt-1">Per engagement</div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="border border-border bg-panel">
        <div className="p-2 border-b border-border bg-[#0d0d0d]">
          <h3 className="text-[9px] font-bold text-amber tracking-[0.15em]">▸ RECENT TRANSACTIONS</h3>
        </div>
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[7px] tracking-[0.15em] text-textDim">
              <th className="p-2">CLIENT</th>
              <th className="p-2 text-right">AMOUNT</th>
              <th className="p-2 text-center">STATUS</th>
              <th className="p-2 text-right">DATE</th>
            </tr>
          </thead>
          <tbody>
            {data.recentTransactions.length === 0 ? (
              <tr><td colSpan={4} className="p-8 text-center text-textDark text-[9px]">NO TRANSACTIONS YET</td></tr>
            ) : data.recentTransactions.map((t, i) => (
              <tr key={i} className="border-b border-border hover:bg-amber/[0.02]">
                <td className="p-2 text-[10px] text-cyan font-bold">{t.client}</td>
                <td className="p-2 text-[10px] text-right font-bold text-green">KES {fmt(t.amount)}</td>
                <td className="p-2 text-center">
                  <span className={`text-[7px] font-bold px-1.5 py-0.5 border rounded-sm ${
                    t.status === 'signed' || t.status === 'completed' ? 'text-green border-green-dim bg-green/10' :
                    t.status === 'sent' ? 'text-cyan border-cyan/30 bg-cyan/10' :
                    'text-amber border-amber-dim bg-amber/10'
                  }`}>
                    {t.status.toUpperCase()}
                  </span>
                </td>
                <td className="p-2 text-[9px] text-right text-textDim">{t.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
