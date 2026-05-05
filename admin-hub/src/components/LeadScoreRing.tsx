import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface LeadScoreRingProps {
  score: number;
  priority: 'Hot' | 'Warm' | 'Cold';
  factors: string[];
}

export const LeadScoreRing: React.FC<LeadScoreRingProps> = ({ score, priority, factors }) => {
  const [isHovered, setIsHovered] = useState(false);

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  let colorClass = 'text-emerald border-emerald/30';
  let strokeColor = '#10B981';
  let bgColor = 'bg-emerald/10';

  if (priority === 'Hot' || score >= 80) {
    colorClass = 'text-amber border-amber/30';
    strokeColor = '#F59E0B';
    bgColor = 'bg-amber/10';
  } else if (priority === 'Warm' || score >= 60) {
    colorClass = 'text-indigo border-indigo/30';
    strokeColor = '#6366F1';
    bgColor = 'bg-indigo/10';
  }

  return (
    <div 
      className="relative flex flex-col items-center group cursor-help"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        <svg className="transform -rotate-90 w-full h-full" viewBox="0 0 48 48">
          {/* Background Ring */}
          <circle 
            cx="24" cy="24" r={radius} 
            stroke="currentColor" strokeWidth="4" fill="transparent" 
            className="text-borderLight"
          />
          {/* Progress Ring */}
          <motion.circle 
            cx="24" cy="24" r={radius} 
            stroke={strokeColor} strokeWidth="4" fill="transparent" 
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1, ease: "easeOut" }}
            strokeLinecap="round"
          />
        </svg>
        <span className={`absolute font-display font-bold text-lg ${colorClass.split(' ')[0]}`}>
          {score}
        </span>
      </div>
      
      <div className={`mt-2 text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border ${colorClass} ${bgColor}`}>
        {priority}
      </div>

      <AnimatePresence>
        {isHovered && factors.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute left-16 top-0 z-50 w-64 p-4 glass-panel rounded-xl shadow-2xl pointer-events-none"
          >
            <div className="text-xs uppercase tracking-widest text-textMuted font-bold mb-2">Top AI Factors</div>
            <ul className="space-y-1">
              {factors.map((factor, idx) => {
                const isPositive = factor.includes('+');
                const isNegative = factor.includes('-');
                return (
                  <li key={idx} className="text-xs flex items-start gap-2">
                    {isPositive ? <span className="text-emerald font-bold mt-0.5">+</span> : 
                     isNegative ? <span className="text-amber font-bold mt-0.5">-</span> : 
                     <span className="text-indigo font-bold mt-0.5">•</span>}
                    <span className="text-textMain leading-relaxed">{factor}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
