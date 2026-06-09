import React, { useState } from 'react';

interface LeadScoreRingProps { score: number; priority: string; factors: string[] }

export const LeadScoreRing: React.FC<LeadScoreRingProps> = ({ score, priority, factors }) => {
  const [hovered, setHovered] = useState(false);
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  let color = '#00ff41';
  if (priority === 'Hot' || score >= 80) color = '#ff8c00';
  else if (priority === 'Warm' || score >= 60) color = '#6366F1';

  return (
    <div className="relative flex flex-col items-center cursor-help" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className="relative w-10 h-10 flex items-center justify-center">
        <svg className="transform -rotate-90 w-full h-full" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r={r} stroke="#2a2a2a" strokeWidth="3" fill="transparent" />
          <circle cx="20" cy="20" r={r} stroke={color} strokeWidth="3" fill="transparent"
            strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
        </svg>
        <span className="absolute text-[10px] font-bold" style={{ color }}>{score}</span>
      </div>
      <div className={`mt-1 text-[7px] font-bold tracking-[0.1em] px-1 py-0.5 border rounded-sm`}
        style={{ color, borderColor: color + '40', background: color + '15' }}>
        {priority?.toUpperCase()}
      </div>
      {hovered && factors?.length > 0 && (
        <div className="absolute left-14 top-0 z-50 w-48 p-2 border border-border bg-panel text-[9px]">
          <div className="text-textDim font-bold mb-1 tracking-[0.1em]">AI FACTORS</div>
          {factors.map((f, i) => <div key={i} className="text-text mb-0.5">• {f}</div>)}
        </div>
      )}
    </div>
  );
};
