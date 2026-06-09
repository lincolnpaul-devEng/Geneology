import React from 'react';

interface AnalyticsHubProps {
  stats: { total: number; newLeads: number; velocity: number; pipelineValue: number; winRate: number };
}

export const AnalyticsHub: React.FC<AnalyticsHubProps> = ({ stats }) => {
  const fmt = (val: number) => {
    if (val >= 1000000) return `KES ${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `KES ${(val / 1000).toFixed(0)}K`;
    return `KES ${val}`;
  };

  const cards = [
    { label: 'PIPELINE VALUE', value: fmt(stats.pipelineValue), color: 'text-green', border: 'border-green-dim' },
    { label: 'LEAD VELOCITY', value: `${stats.velocity > 0 ? '+' : ''}${stats.velocity}%`, color: 'text-cyan', border: 'border-cyan/30' },
    { label: 'TOTAL INTAKE', value: stats.total.toString(), color: 'text-text', border: 'border-border-bright' },
    { label: 'WIN RATE', value: `${stats.winRate}%`, color: 'text-amber', border: 'border-amber-dim' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4">
      {cards.map(card => (
        <div key={card.label} className={`border ${card.border} bg-panel p-3`}>
          <div className="text-[8px] text-textDim tracking-[0.2em] mb-1">{card.label}</div>
          <div className={`text-[18px] font-bold ${card.color} leading-none mb-1`}>{card.value}</div>
          <div className="text-[8px] text-textDark tracking-[0.1em]">LIVE</div>
        </div>
      ))}
    </div>
  );
};
