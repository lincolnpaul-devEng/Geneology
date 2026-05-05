import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { motion } from 'framer-motion';

interface ProposalModalProps {
  lead: any;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ProposalItem {
  id: string;
  val1: string;
  val2: string;
}

export const ProposalModal: React.FC<ProposalModalProps> = ({ lead, isOpen, onClose, onSuccess }) => {
  const [execSummary, setExecSummary] = useState('');
  const [solution, setSolution] = useState('');
  const [scope, setScope] = useState<ProposalItem[]>([]);
  const [timeline, setTimeline] = useState<ProposalItem[]>([]);
  const [pricing, setPricing] = useState<ProposalItem[]>([]);
  const [terms, setTerms] = useState('50% deposit required.');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lead && isOpen) {
      setExecSummary(`Based on our initial assessment, Tedora Limited proposes a tactical implementation to solve the challenges identified for ${lead.client_name}.`);
      setSolution("");
      setScope([{ id: Math.random().toString(), val1: 'Discovery & Analysis', val2: 'Detailed requirement gathering phase.' }]);
      setTimeline([{ id: Math.random().toString(), val1: 'Phase 1: Discovery', val2: 'Week 1-2' }]);
      setPricing([{ id: Math.random().toString(), val1: 'Discovery & Strategy', val2: '0' }]);
    }
  }, [lead, isOpen]);

  const addRow = (type: 'scope' | 'timeline' | 'pricing') => {
    const newItem = { id: Math.random().toString(), val1: '', val2: '' };
    if (type === 'scope') setScope([...scope, newItem]);
    if (type === 'timeline') setTimeline([...timeline, newItem]);
    if (type === 'pricing') setPricing([...pricing, newItem]);
  };

  const removeRow = (id: string, type: 'scope' | 'timeline' | 'pricing') => {
    if (type === 'scope') setScope(scope.filter(i => i.id !== id));
    if (type === 'timeline') setTimeline(timeline.filter(i => i.id !== id));
    if (type === 'pricing') setPricing(pricing.filter(i => i.id !== id));
  };

  const updateRow = (id: string, field: 'val1' | 'val2', value: string, type: 'scope' | 'timeline' | 'pricing') => {
    const updater = (items: ProposalItem[]) => items.map(i => i.id === id ? { ...i, [field]: value } : i);
    if (type === 'scope') setScope(updater(scope));
    if (type === 'timeline') setTimeline(updater(timeline));
    if (type === 'pricing') setPricing(updater(pricing));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const { data: proposal, error: pError } = await supabase.from('tedora_proposals').insert({
        lead_id: lead.id,
        executive_summary: execSummary,
        proposed_solution: solution,
        scope_of_work: scope,
        timeline: timeline,
        investment: pricing,
        terms: terms,
        status: 'sent'
      }).select().single();

      if (pError) throw pError;

      const { error: fError } = await supabase.functions.invoke('send-proposal', {
        body: { leadId: lead.id, proposalId: proposal.id, email: lead.client_email, name: lead.client_name }
      });
      if (fError) throw fError;

      // Update lead status
      await supabase.from('tedora_leads').update({ status: 'proposal_sent', proposal_sent: true }).eq('id', lead.id);

      onSuccess();
      onClose();
    } catch (err: any) {
      alert(err.message || 'Failed to dispatch proposal');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center glass-panel p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-panel border border-borderLight rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="p-5 border-b border-borderLight flex justify-between items-center bg-panel/50">
          <h2 className="font-display text-lg font-bold uppercase tracking-tight">Proposal Composer</h2>
          <button onClick={onClose} className="text-textMuted hover:text-white transition-colors text-2xl">&times;</button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1 space-y-6 text-sm">
          <div>
            <label className="block text-[10px] font-bold text-textMuted mb-2 uppercase tracking-widest">Executive Summary</label>
            <textarea 
              value={execSummary}
              onChange={(e) => setExecSummary(e.target.value)}
              className="w-full bg-base border border-borderLight rounded-lg p-3 text-textMain focus:border-indigo outline-none transition-colors" 
              rows={3} 
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-textMuted mb-2 uppercase tracking-widest">Proposed Solution</label>
            <textarea 
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              className="w-full bg-base border border-borderLight rounded-lg p-3 text-textMain focus:border-indigo outline-none transition-colors" 
              rows={4} 
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Scope */}
            <div className="p-4 bg-base/50 rounded-lg border border-borderLight">
              <div className="flex justify-between items-center mb-4">
                <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Scope of Work</label>
                <button onClick={() => addRow('scope')} className="text-[10px] text-indigo hover:text-indigo/80 font-bold uppercase tracking-wider">+ Add Item</button>
              </div>
              <div className="space-y-2">
                {scope.map(item => (
                  <div key={item.id} className="flex gap-2">
                    <input 
                      type="text" placeholder="Title" value={item.val1} 
                      onChange={(e) => updateRow(item.id, 'val1', e.target.value, 'scope')}
                      className="flex-1 bg-base border border-borderLight rounded p-2 text-xs text-white" 
                    />
                    <input 
                      type="text" placeholder="Desc" value={item.val2} 
                      onChange={(e) => updateRow(item.id, 'val2', e.target.value, 'scope')}
                      className="flex-[2] bg-base border border-borderLight rounded p-2 text-xs text-white" 
                    />
                    <button onClick={() => removeRow(item.id, 'scope')} className="bg-amber/10 text-amber px-2 rounded hover:bg-amber/20">&times;</button>
                  </div>
                ))}
              </div>
            </div>

            {/* Timeline */}
            <div className="p-4 bg-base/50 rounded-lg border border-borderLight">
              <div className="flex justify-between items-center mb-4">
                <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Timeline & Phases</label>
                <button onClick={() => addRow('timeline')} className="text-[10px] text-indigo hover:text-indigo/80 font-bold uppercase tracking-wider">+ Add Phase</button>
              </div>
              <div className="space-y-2">
                {timeline.map(item => (
                  <div key={item.id} className="flex gap-2">
                    <input 
                      type="text" placeholder="Phase" value={item.val1} 
                      onChange={(e) => updateRow(item.id, 'val1', e.target.value, 'timeline')}
                      className="flex-1 bg-base border border-borderLight rounded p-2 text-xs text-white" 
                    />
                    <input 
                      type="text" placeholder="Duration" value={item.val2} 
                      onChange={(e) => updateRow(item.id, 'val2', e.target.value, 'timeline')}
                      className="flex-[2] bg-base border border-borderLight rounded p-2 text-xs text-white" 
                    />
                    <button onClick={() => removeRow(item.id, 'timeline')} className="bg-amber/10 text-amber px-2 rounded hover:bg-amber/20">&times;</button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pricing */}
            <div className="p-4 bg-base/50 rounded-lg border border-borderLight">
              <div className="flex justify-between items-center mb-4">
                <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Required Investment</label>
                <button onClick={() => addRow('pricing')} className="text-[10px] text-indigo hover:text-indigo/80 font-bold uppercase tracking-wider">+ Add Cost</button>
              </div>
              <div className="space-y-2">
                {pricing.map(item => (
                  <div key={item.id} className="flex gap-2">
                    <input 
                      type="text" placeholder="Item" value={item.val1} 
                      onChange={(e) => updateRow(item.id, 'val1', e.target.value, 'pricing')}
                      className="flex-1 bg-base border border-borderLight rounded p-2 text-xs text-white" 
                    />
                    <input 
                      type="text" placeholder="Amount ($)" value={item.val2} 
                      onChange={(e) => updateRow(item.id, 'val2', e.target.value, 'pricing')}
                      className="flex-[2] bg-base border border-borderLight rounded p-2 text-xs text-white" 
                    />
                    <button onClick={() => removeRow(item.id, 'pricing')} className="bg-amber/10 text-amber px-2 rounded hover:bg-amber/20">&times;</button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-textMuted mb-2 uppercase tracking-widest">Terms & Notes</label>
              <textarea 
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full bg-base border border-borderLight rounded-lg p-3 text-textMain focus:border-indigo outline-none transition-colors h-[100px]" 
              />
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-borderLight flex justify-end gap-3 bg-panel/50">
          <button onClick={onClose} className="px-5 py-2 text-xs font-bold text-textMuted hover:text-white uppercase tracking-wider transition-colors">Cancel</button>
          <button 
            onClick={handleSubmit} 
            disabled={loading}
            className="px-6 py-2 text-xs font-bold bg-indigo hover:bg-indigo/80 text-white rounded-lg transition-all shadow-lg shadow-indigo/20 disabled:opacity-50 uppercase tracking-widest"
          >
            {loading ? 'Dispatching...' : 'Dispatch Proposal'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
