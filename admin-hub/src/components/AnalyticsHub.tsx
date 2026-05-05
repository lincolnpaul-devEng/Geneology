import React from 'react';
import { TrendingUp, Users, DollarSign, Activity } from 'lucide-react';
import { motion } from 'framer-motion';

interface AnalyticsHubProps {
  stats: {
    total: number;
    newLeads: number;
    velocity: number; // % change
    pipelineValue: number;
    winRate: number;
  };
}

export const AnalyticsHub: React.FC<AnalyticsHubProps> = ({ stats }) => {
  const formatCurrency = (val: number) => {
    if (val >= 1000000) return `Kes ${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `Kes ${(val / 1000).toFixed(0)}k`;
    return `Kes ${val}`;
  };

  const cards = [
    { 
      label: 'Pipeline Value', 
      value: formatCurrency(stats.pipelineValue), 
      sub: 'Active Engagements', 
      icon: DollarSign, 
      color: 'text-emerald',
      bg: 'bg-emerald/10'
    },
    { 
      label: 'Lead Velocity', 
      value: `${stats.velocity > 0 ? '+' : ''}${stats.velocity}%`, 
      sub: 'vs Last Week', 
      icon: Activity, 
      color: 'text-indigo',
      bg: 'bg-indigo/10'
    },
    { 
      label: 'Total Intake', 
      value: stats.total.toString(), 
      sub: 'All-time Leads', 
      icon: Users, 
      color: 'text-white',
      bg: 'bg-white/10'
    },
    { 
      label: 'Win Rate', 
      value: `${stats.winRate}%`, 
      sub: 'Conversion Efficiency', 
      icon: TrendingUp, 
      color: 'text-amber',
      bg: 'bg-amber/10'
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
      {cards.map((card, i) => (
        <motion.div
          key={card.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.1 }}
          className="glass-panel p-5 rounded-xl border border-borderLight hover:border-borderLight/60 transition-all group"
        >
          <div className="flex justify-between items-start mb-3">
            <div className={`p-2 rounded-lg ${card.bg} ${card.color}`}>
              <card.icon size={18} />
            </div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-textMuted">
              Live
            </div>
          </div>
          <div className="text-[10px] text-textMuted uppercase tracking-widest font-bold mb-1">{card.label}</div>
          <div className={`text-2xl font-display font-bold mb-1 ${card.color}`}>
            {card.value}
          </div>
          <div className="text-[10px] text-textMuted font-medium italic">
            {card.sub}
          </div>
        </motion.div>
      ))}
    </div>
  );
};
