import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

interface Props { lead: any; isOpen: boolean; onClose: () => void; onSuccess: () => void; }
interface PI { id: string; val1: string; val2: string; }

export const ProposalModal: React.FC<Props> = ({ lead, isOpen, onClose, onSuccess }) => {
  const [execSummary, setExecSummary] = useState('');
  const [solution, setSolution] = useState('');
  const [scope, setScope] = useState<PI[]>([]);
  const [timeline, setTimeline] = useState<PI[]>([]);
  const [pricing, setPricing] = useState<PI[]>([]);
  const [terms, setTerms] = useState('50% deposit required.');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lead && isOpen) {
      setExecSummary(`Tedora Limited proposes a tactical implementation for ${lead.client_name}.`);
      setSolution('');
      setScope([{ id: Math.random().toString(), val1: 'Discovery & Analysis', val2: 'Detailed requirement gathering.' }]);
      setTimeline([{ id: Math.random().toString(), val1: 'Phase 1: Discovery', val2: 'Week 1-2' }]);
      setPricing([{ id: Math.random().toString(), val1: 'Discovery & Strategy', val2: '0' }]);
    }
  }, [lead, isOpen]);

  const addRow = (type: 'scope' | 'timeline' | 'pricing') => {
    const n = { id: Math.random().toString(), val1: '', val2: '' };
    if (type === 'scope') setScope([...scope, n]);
    if (type === 'timeline') setTimeline([...timeline, n]);
    if (type === 'pricing') setPricing([...pricing, n]);
  };
  const removeRow = (id: string, type: 'scope' | 'timeline' | 'pricing') => {
    if (type === 'scope') setScope(scope.filter(i => i.id !== id));
    if (type === 'timeline') setTimeline(timeline.filter(i => i.id !== id));
    if (type === 'pricing') setPricing(pricing.filter(i => i.id !== id));
  };
  const updateRow = (id: string, field: 'val1' | 'val2', value: string, type: 'scope' | 'timeline' | 'pricing') => {
    const u = (items: PI[]) => items.map(i => i.id === id ? { ...i, [field]: value } : i);
    if (type === 'scope') setScope(u(scope));
    if (type === 'timeline') setTimeline(u(timeline));
    if (type === 'pricing') setPricing(u(pricing));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const { data: proposal, error: pError } = await supabase.from('tedora_proposals').insert({
        lead_id: lead.id, executive_summary: execSummary, proposed_solution: solution,
        scope_of_work: scope, timeline: timeline, investment: pricing, terms, status: 'sent'
      }).select().single();
      if (pError) throw pError;
      const { error: fError } = await supabase.functions.invoke('send-proposal', { body: { leadId: lead.id, proposalId: proposal.id, email: lead.client_email, name: lead.client_name } });
      if (fError) throw fError;
      await supabase.from('tedora_leads').update({ status: 'proposal_sent', proposal_sent: true }).eq('id', lead.id);
      onSuccess(); onClose();
    } catch (err: any) { alert(err.message || 'Failed to dispatch'); } finally { setLoading(false); }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/80 p-4">
      <div className="bg-panel border border-border w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div className="p-3 border-b border-border flex justify-between items-center bg-[#0d0d0d]">
          <h2 className="text-[11px] font-bold text-amber tracking-[0.1em]">▸ PROPOSAL COMPOSER</h2>
          <button onClick={onClose} className="text-textDim hover:text-amber text-[14px]">✕</button>
        </div>
        <div className="p-4 overflow-y-auto flex-1 space-y-3 text-[10px]">
          <div>
            <label className="text-[8px] text-amber tracking-[0.1em] block mb-1">EXECUTIVE SUMMARY</label>
            <textarea value={execSummary} onChange={e => setExecSummary(e.target.value)} className="w-full bg-[#111] border border-border text-green p-2 outline-none focus:border-amber min-h-[60px]" />
          </div>
          <div>
            <label className="text-[8px] text-amber tracking-[0.1em] block mb-1">PROPOSED SOLUTION</label>
            <textarea value={solution} onChange={e => setSolution(e.target.value)} className="w-full bg-[#111] border border-border text-green p-2 outline-none focus:border-amber min-h-[80px]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#111] border border-border p-2">
              <div className="flex justify-between mb-2"><span className="text-[8px] text-amber">SCOPE</span><button onClick={() => addRow('scope')} className="text-[8px] text-cyan">+ ADD</button></div>
              {scope.map(item => (
                <div key={item.id} className="flex gap-1 mb-1">
                  <input type="text" placeholder="Title" value={item.val1} onChange={e => updateRow(item.id, 'val1', e.target.value, 'scope')} className="flex-1 bg-[#0a0a0a] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" />
                  <input type="text" placeholder="Desc" value={item.val2} onChange={e => updateRow(item.id, 'val2', e.target.value, 'scope')} className="flex-[2] bg-[#0a0a0a] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" />
                  <button onClick={() => removeRow(item.id, 'scope')} className="text-red px-1">✕</button>
                </div>
              ))}
            </div>
            <div className="bg-[#111] border border-border p-2">
              <div className="flex justify-between mb-2"><span className="text-[8px] text-amber">TIMELINE</span><button onClick={() => addRow('timeline')} className="text-[8px] text-cyan">+ ADD</button></div>
              {timeline.map(item => (
                <div key={item.id} className="flex gap-1 mb-1">
                  <input type="text" placeholder="Phase" value={item.val1} onChange={e => updateRow(item.id, 'val1', e.target.value, 'timeline')} className="flex-1 bg-[#0a0a0a] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" />
                  <input type="text" placeholder="Duration" value={item.val2} onChange={e => updateRow(item.id, 'val2', e.target.value, 'timeline')} className="flex-[2] bg-[#0a0a0a] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" />
                  <button onClick={() => removeRow(item.id, 'timeline')} className="text-red px-1">✕</button>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#111] border border-border p-2">
              <div className="flex justify-between mb-2"><span className="text-[8px] text-amber">INVESTMENT</span><button onClick={() => addRow('pricing')} className="text-[8px] text-cyan">+ ADD</button></div>
              {pricing.map(item => (
                <div key={item.id} className="flex gap-1 mb-1">
                  <input type="text" placeholder="Item" value={item.val1} onChange={e => updateRow(item.id, 'val1', e.target.value, 'pricing')} className="flex-1 bg-[#0a0a0a] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" />
                  <input type="text" placeholder="Amount" value={item.val2} onChange={e => updateRow(item.id, 'val2', e.target.value, 'pricing')} className="flex-[2] bg-[#0a0a0a] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" />
                  <button onClick={() => removeRow(item.id, 'pricing')} className="text-red px-1">✕</button>
                </div>
              ))}
            </div>
            <div>
              <label className="text-[8px] text-amber tracking-[0.1em] block mb-1">TERMS</label>
              <textarea value={terms} onChange={e => setTerms(e.target.value)} className="w-full bg-[#111] border border-border text-green p-2 outline-none focus:border-amber h-[80px]" />
            </div>
          </div>
        </div>
        <div className="p-3 border-t border-border flex justify-end gap-2 bg-[#0d0d0d]">
          <button onClick={onClose} className="px-4 py-1.5 text-[9px] text-textDim border border-border hover:text-text">CANCEL</button>
          <button onClick={handleSubmit} disabled={loading} className="px-4 py-1.5 text-[9px] font-bold bg-amber text-black hover:bg-amber-dim disabled:opacity-50">
            {loading ? 'DISPATCHING...' : 'DISPATCH'}
          </button>
        </div>
      </div>
    </div>
  );
};
