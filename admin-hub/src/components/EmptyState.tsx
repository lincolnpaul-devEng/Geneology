import React from 'react';
import { motion } from 'framer-motion';
import { Rocket, Import, Cpu, Settings, ChevronRight } from 'lucide-react';

export const EmptyState: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-20 h-20 bg-indigo/10 text-indigo rounded-2xl flex items-center justify-center mb-8 border border-indigo/20 shadow-[0_0_30px_rgba(99,102,241,0.2)]"
      >
        <Rocket size={40} />
      </motion.div>
      
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <h2 className="text-3xl font-display font-bold text-white mb-4 uppercase tracking-tight">No Leads Found</h2>
        <p className="text-textMuted max-w-md mx-auto mb-10 text-sm leading-relaxed">
          The dashboard is currently empty. Follow the steps below to get started and manage your business leads.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
        {[
          { 
            label: 'Add New Lead', 
            icon: Import, 
            desc: 'Manually add a new client or import from a CSV file.' 
          },
          { 
            label: 'Set Up Scoring', 
            icon: Cpu, 
            desc: 'Define how lead scores are calculated for your business.' 
          },
          { 
            label: 'Account Setup', 
            icon: Settings, 
            desc: 'Configure your company profile and team access.' 
          },
        ].map((step, i) => (
          <motion.button
            key={step.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + (i * 0.1) }}
            className="glass-panel p-6 rounded-xl border border-borderLight hover:border-indigo/50 hover:bg-indigo/5 transition-all group text-left"
          >
            <div className="p-3 bg-base rounded-lg text-textMuted group-hover:text-indigo transition-colors w-fit mb-4">
              <step.icon size={24} />
            </div>
            <h3 className="text-sm font-bold text-white uppercase tracking-tight mb-2 flex items-center justify-between">
              {step.label} <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
            </h3>
            <p className="text-xs text-textMuted leading-relaxed">{step.desc}</p>
          </motion.button>
        ))}
      </div>
    </div>
  );
};
