import React from 'react';
import { LeadScoreRing } from './LeadScoreRing';
import { Mail, MessageSquare, ExternalLink, ChevronUp, ChevronDown, Filter } from 'lucide-react';
import { motion } from 'framer-motion';

interface DataTableProps {
  leads: any[];
  onSelectLead: (lead: any) => void;
  onSort: (field: string) => void;
  sortField: string;
  sortOrder: 'asc' | 'desc';
  onFilter: (status: string) => void;
  activeFilter: string;
}

export const DataTable: React.FC<DataTableProps> = ({ 
  leads, 
  onSelectLead, 
  onSort, 
  sortField, 
  sortOrder,
  onFilter,
  activeFilter
}) => {
  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return null;
    return sortOrder === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />;
  };

  return (
    <div className="glass-panel rounded-xl overflow-hidden border border-borderLight shadow-2xl">
      <div className="p-4 bg-panel/50 border-b border-borderLight flex justify-between items-center">
        <div className="flex gap-2">
          {['all', 'new', 'scheduled', 'proposal_sent', 'signed'].map(s => (
            <button 
              key={s}
              onClick={() => onFilter(s)}
              className={`px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-md border transition-all ${activeFilter === s ? 'bg-indigo border-indigo text-white shadow-lg shadow-indigo/20' : 'border-borderLight text-textMuted hover:border-textMuted'}`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-textMuted">
          <Filter size={14} />
          <span className="text-[10px] font-bold uppercase tracking-widest">Active Filters</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-base/30 border-b border-borderLight text-[10px] uppercase tracking-widest text-textMuted">
              <th className="p-4 font-semibold w-32 text-center cursor-pointer hover:text-white transition-colors" onClick={() => onSort('ai_score')}>
                <div className="flex items-center justify-center gap-1">Lead Score <SortIcon field="ai_score" /></div>
              </th>
              <th className="p-4 font-semibold cursor-pointer hover:text-white transition-colors" onClick={() => onSort('client_name')}>
                <div className="flex items-center gap-1">Client Details <SortIcon field="client_name" /></div>
              </th>
              <th className="p-4 font-semibold w-1/3">Project Requirements</th>
              <th className="p-4 font-semibold cursor-pointer hover:text-white transition-colors" onClick={() => onSort('created_at')}>
                <div className="flex items-center gap-1">Logistics <SortIcon field="created_at" /></div>
              </th>
              <th className="p-4 font-semibold text-right">Contact</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderLight">
            {leads.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-20 text-center">
                  <div className="flex flex-col items-center gap-4 text-textMuted">
                    <div className="p-4 bg-white/5 rounded-full"><Filter size={32} /></div>
                    <p className="text-sm font-medium">No results found for the current query parameters.</p>
                  </div>
                </td>
              </tr>
            ) : leads.map((lead) => {
              const intel = lead.lead_intelligence?.[0] || { ai_score: 0, priority_label: 'Cold', top_contributing_factors: [] };
              const isHighPriority = intel.ai_score > 85;
              
              return (
                <motion.tr 
                  key={lead.id} 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onClick={() => onSelectLead(lead)}
                  className={`cursor-pointer transition-all border-b border-borderLight last:border-0 group relative ${isHighPriority ? 'bg-indigo/5 hover:bg-indigo/10 border-indigo/20' : 'hover:bg-white/[0.02]'}`}
                >
                  {isHighPriority && (
                    <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-indigo shadow-[0_0_10px_rgba(99,102,241,1)]" />
                  )}
                  
                  <td className="p-4 align-top flex justify-center">
                    <LeadScoreRing score={intel.ai_score} priority={intel.priority_label} factors={intel.top_contributing_factors} />
                  </td>
                  
                  <td className="p-4 align-top">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="text-sm font-semibold text-white">{lead.client_name}</div>
                      {isHighPriority && <span className="text-[10px] font-black text-indigo tracking-tighter">PREMIUM</span>}
                    </div>
                    <div className="text-[10px] text-textMuted mb-0.5">{lead.company_name || 'Individual Entity'}</div>
                    <div className="text-[9px] text-indigo/70 font-mono mb-2">{lead.client_email}</div>
                    <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold tracking-wider uppercase ${lead.status === 'new' ? 'text-indigo border-indigo/20 bg-indigo/10' : 'text-textMuted border-borderLight'}`}>
                      {lead.status.replace('_', ' ')}
                    </span>
                  </td>
                  
                  <td className="p-4 align-top text-xs">
                    <div className="text-textMuted line-clamp-2 mb-2 leading-relaxed">
                      <strong className="text-indigo/80">Goal:</strong> {lead.goals}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(lead.tech_stack || []).slice(0, 3).map((tech: string) => (
                        <span key={tech} className="px-1.5 py-0.5 bg-black/30 border border-borderLight rounded text-[8px] font-bold text-textMuted uppercase">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </td>
                  
                  <td className="p-4 align-top text-xs text-textMuted space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-emerald" />
                      Budget: <strong className="text-white">{lead.budget_range || 'TBD'}</strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-indigo" />
                      Time: <strong className="text-white">{lead.timeline || 'Flexible'}</strong>
                    </div>
                  </td>
                  
                  <td className="p-4 align-top text-right">
                    <div className="flex items-center justify-end gap-2 mb-3 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                      <a href={`mailto:${lead.client_email}`} onClick={e => e.stopPropagation()} className="p-2 rounded bg-borderLight/20 hover:bg-indigo text-white transition-all">
                        <Mail size={14} />
                      </a>
                      <a href={`https://wa.me/${lead.phone?.replace(/[^0-9]/g,'')}`} onClick={e => e.stopPropagation()} className="p-2 rounded bg-borderLight/20 hover:bg-emerald text-white transition-all">
                        <MessageSquare size={14} />
                      </a>
                    </div>
                    <button className="text-[10px] text-textMuted hover:text-white font-bold flex items-center justify-end gap-1 ml-auto transition-colors">
                      View Profile <ExternalLink size={10} />
                    </button>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
