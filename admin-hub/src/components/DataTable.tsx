import React from 'react';
import { LeadScoreRing } from './LeadScoreRing';

interface DataTableProps {
  leads: any[];
  onSelectLead: (lead: any) => void;
  onSort: (field: string) => void;
  sortField: string;
  sortOrder: 'asc' | 'desc';
  onFilter: (status: string) => void;
  activeFilter: string;
  onDeleteLead?: (id: string) => void;
  showDelete?: boolean;
}

export const DataTable: React.FC<DataTableProps> = ({ leads, onSelectLead, onSort, onFilter, activeFilter, onDeleteLead, showDelete }) => {
  return (
    <div className="border border-border bg-panel">
      <div className="p-2 border-b border-border flex justify-between items-center bg-[#0d0d0d]">
        <div className="flex gap-1">
          {['all', 'new', 'scheduled', 'proposal_sent', 'signed'].map(s => (
            <button key={s} onClick={() => onFilter(s)}
              className={`px-2 py-0.5 text-[8px] font-bold tracking-[0.15em] border rounded-sm transition-all ${activeFilter === s ? 'border-amber text-amber bg-amber/10' : 'border-border text-textDim hover:border-border-bright'}`}>
              {s.toUpperCase()}
            </button>
          ))}
        </div>
        <span className="text-[8px] text-textDark tracking-[0.1em]">ACTIVE FILTERS</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border text-[8px] tracking-[0.15em] text-textDim bg-[#0d0d0d]">
              <th className="p-2 font-normal w-20 text-center cursor-pointer hover:text-amber" onClick={() => onSort('ai_score')}>SCORE</th>
              <th className="p-2 font-normal cursor-pointer hover:text-amber" onClick={() => onSort('client_name')}>CLIENT</th>
              <th className="p-2 font-normal w-1/3">REQUIREMENTS</th>
              <th className="p-2 font-normal cursor-pointer hover:text-amber" onClick={() => onSort('created_at')}>LOGISTICS</th>
              <th className="p-2 font-normal text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {leads.length === 0 ? (
              <tr><td colSpan={5} className="p-12 text-center text-textDark text-[10px] tracking-[0.1em]">NO RESULTS FOR CURRENT QUERY</td></tr>
            ) : leads.map(lead => {
              const intel = lead.lead_intelligence?.[0] || { ai_score: 0, priority_label: 'Cold', top_contributing_factors: [] };
              const isHigh = intel.ai_score > 85;
              return (
                <tr key={lead.id} onClick={() => onSelectLead(lead)}
                  className={`cursor-pointer border-b border-border hover:bg-amber/[0.03] transition-colors ${isHigh ? 'border-l-2 border-l-amber' : ''}`}>
                  <td className="p-2 align-top flex justify-center">
                    <LeadScoreRing score={intel.ai_score} priority={intel.priority_label} factors={intel.top_contributing_factors} />
                  </td>
                  <td className="p-2 align-top">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[11px] font-bold text-cyan">{lead.client_name}</span>
                      {isHigh && <span className="text-[7px] font-bold text-amber">PREMIUM</span>}
                    </div>
                    <div className="text-[9px] text-textDim">{lead.company_name || 'Individual'}</div>
                    <div className="text-[8px] text-cyan/50 font-mono">{lead.client_email}</div>
                    <span className={`inline-block mt-1 px-1.5 py-0.5 border text-[7px] font-bold tracking-wider ${lead.status === 'new' ? 'text-amber border-amber-dim bg-amber/10' : 'text-textDim border-border'}`}>
                      {lead.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </td>
                  <td className="p-2 align-top text-[10px]">
                    <div className="text-textDim line-clamp-2 mb-1"><span className="text-amber">▸</span> {lead.goals}</div>
                  </td>
                  <td className="p-2 align-top text-[10px] text-textDim">
                    <div><span className="text-green">●</span> Budget: <span className="text-text">{lead.budget_range || 'TBD'}</span></div>
                    <div className="mt-0.5"><span className="text-cyan">●</span> Time: <span className="text-text">{lead.timeline || 'Flexible'}</span></div>
                  </td>
                  <td className="p-2 align-top text-right">
                    <div className="flex items-center justify-end gap-2">
                      {showDelete && onDeleteLead && (
                        <button onClick={(e) => { e.stopPropagation(); onDeleteLead(lead.id); }}
                          className="text-[8px] font-bold tracking-[0.05em] px-2 py-0.5 border border-red/40 text-red bg-red/10 hover:bg-red/20 hover:border-red/60 rounded-sm transition-all"
                          title="Delete lead">✕ DELETE</button>
                      )}
                      <button onClick={() => onSelectLead(lead)} className="text-[8px] text-textDim hover:text-amber font-bold tracking-[0.1em]">VIEW →</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
