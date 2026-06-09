import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Loader2, ExternalLink } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface ProposalItem { id: string; description: string; amount: number; }
interface Proposal { id: string; lead_id: string; client_name: string; client_email: string; title: string; status: string; total_amount: number; created_at: string; items: ProposalItem[]; executive_summary?: string; problem_statement?: string; proposed_solution?: string; scope_of_work?: any[]; timeline?: any[]; terms?: string; }
interface ProposalHubProps { showToast: (text: string, type: 'success' | 'error') => void; }

export const ProposalHub: React.FC<ProposalHubProps> = ({ showToast }) => {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [problem, setProblem] = useState('');
  const [solution, setSolution] = useState('');
  const [items, setItems] = useState<ProposalItem[]>([{ id: '1', description: 'Discovery & Strategy', amount: 0 }]);
  const [scopeItems, setScopeItems] = useState([{ id: '1', title: 'Discovery & Analysis', description: 'Detailed requirement gathering phase.' }]);
  const [timelineItems, setTimelineItems] = useState([{ id: '1', phase: 'Phase 1: Discovery', duration: 'Week 1-2' }]);
  const [terms, setTerms] = useState('Standard Tedora Limited terms apply. 50% upfront required.');
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);

  async function fetchProposals() {
    setLoading(true);
    try {
      const { data } = await supabase.from('tedora_proposals').select('*, tedora_leads(client_name)').order('created_at', { ascending: false });
      if (data) setProposals(data.map((p: any) => ({ ...p, client_name: p.tedora_leads?.client_name || 'Unknown', items: p.content?.items || [] })));
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }

  async function fetchLeads() {
    const { data } = await supabase.from('tedora_leads').select('id, client_name, goals, problem_statement').order('created_at', { ascending: false });
    if (data) setLeads(data);
  }

  async function handleUpdateStatus(id: string, newStatus: string) {
    const { error } = await supabase.from('tedora_proposals').update({ status: newStatus }).eq('id', id);
    if (!error) { fetchProposals(); if (selectedProposal?.id === id) setSelectedProposal(prev => prev ? { ...prev, status: newStatus } : null); }
  }

  useEffect(() => { fetchProposals(); fetchLeads(); }, []);

  if (loading && proposals.length === 0) return <div className="flex items-center justify-center h-32 text-textDim text-[9px] tracking-[0.2em] animate-pulse">INITIALIZING...</div>;

  const addItem = () => setItems([...items, { id: Math.random().toString(), description: '', amount: 0 }]);
  const removeItem = (id: string) => setItems(items.filter(i => i.id !== id));
  const updateItem = (id: string, field: 'description' | 'amount', value: any) => setItems(items.map(i => i.id === id ? { ...i, [field]: value } : i));
  const addScope = () => setScopeItems([...scopeItems, { id: Math.random().toString(), title: '', description: '' }]);
  const removeScope = (id: string) => setScopeItems(scopeItems.filter(s => s.id !== id));
  const updateScope = (id: string, field: 'title' | 'description', value: string) => setScopeItems(scopeItems.map(s => s.id === id ? { ...s, [field]: value } : s));
  const addTimeline = () => setTimelineItems([...timelineItems, { id: Math.random().toString(), phase: '', duration: '' }]);
  const removeTimeline = (id: string) => setTimelineItems(timelineItems.filter(t => t.id !== id));
  const updateTimeline = (id: string, field: 'phase' | 'duration', value: string) => setTimelineItems(timelineItems.map(t => t.id === id ? { ...t, [field]: value } : t));
  const total = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const handleCreateProposal = async () => {
    if (!selectedLead?.id || !title || items.length === 0) { showToast('SELECT CLIENT AND PROVIDE TITLE', 'error'); return; }
    if (total <= 0) { showToast('INVESTMENT TOTAL CANNOT BE 0', 'error'); return; }
    setLoading(true);
    try {
      const { error } = await supabase.from('tedora_proposals').insert([{
        lead_id: selectedLead.id, title, executive_summary: summary, problem_statement: problem || selectedLead.problem_statement || '',
        proposed_solution: solution, scope_of_work: scopeItems, timeline: timelineItems,
        investment: items.map(i => ({ label: i.description, amount: Number(i.amount) || 0 })), terms, total_amount: total, status: 'draft', content: { items }
      }]).select().single();
      if (error) throw error;
      showToast('DRAFT FINALIZED', 'success');
      setIsCreating(false); fetchProposals();
      setTitle(''); setSummary(''); setProblem(''); setSolution(''); setItems([{ id: '1', description: 'Discovery & Strategy', amount: 0 }]);
      setScopeItems([{ id: '1', title: 'Discovery & Analysis', description: 'Detailed requirement gathering phase.' }]);
      setTimelineItems([{ id: '1', phase: 'Phase 1: Discovery', duration: 'Week 1-2' }]);
      setTerms('Standard Tedora Limited terms apply. 50% upfront required.'); setSelectedLead(null);
    } catch (err: any) { showToast(err.message || 'FAILED', 'error'); } finally { setLoading(false); }
  };

  const getStatusColor = (status: string) => {
    if (status === 'signed') return 'text-green bg-green/10 border-green-dim';
    if (status === 'sent') return 'text-cyan bg-cyan/10 border-cyan/30';
    if (status === 'viewed') return 'text-amber bg-amber/10 border-amber-dim';
    if (status === 'declined') return 'text-red bg-red/10 border-red-dim';
    return 'text-textDim bg-white/5 border-white/10';
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-[14px] font-bold text-amber tracking-[0.15em]">ACTIVE PIPELINE</h2>
          <p className="text-[8px] text-textDim tracking-[0.2em]">PROPOSAL MANAGEMENT // CONTRACT LIFECYCLE</p>
        </div>
        <button onClick={() => setIsCreating(true)} className="flex items-center gap-1.5 px-4 py-2 bg-amber text-black text-[9px] font-bold tracking-[0.1em] hover:bg-amber-dim">
          <Plus size={10} /> NEW PROPOSAL
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {[
          { label: 'TOTAL PIPELINE', value: `KES ${(proposals.reduce((s, p) => s + p.total_amount, 0) / 1000).toFixed(0)}K`, color: 'text-text' },
          { label: 'PENDING', value: proposals.filter(p => p.status === 'sent' || p.status === 'viewed').length, color: 'text-amber' },
          { label: 'CLOSED WON', value: proposals.filter(p => p.status === 'signed').length, color: 'text-green' },
          { label: 'DRAFTS', value: proposals.filter(p => p.status === 'draft').length, color: 'text-cyan' },
        ].map((stat, i) => (
          <div key={i} className="border border-border bg-panel p-3">
            <p className="text-[7px] text-textDim tracking-[0.2em] mb-1">{stat.label}</p>
            <p className={`text-[16px] font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="border border-border bg-panel">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[8px] tracking-[0.15em] text-textDim bg-[#0d0d0d]">
              <th className="p-2">CLIENT / PROPOSAL</th>
              <th className="p-2 text-center">STATUS</th>
              <th className="p-2 text-right">VALUE (KES)</th>
              <th className="p-2 text-right">DATE</th>
              <th className="p-2 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (<tr><td colSpan={5} className="p-12 text-center"><Loader2 className="animate-spin text-amber mx-auto" size={16} /></td></tr>)
            : proposals.length === 0 ? (<tr><td colSpan={5} className="p-12 text-center text-textDark text-[10px]">NO PROPOSALS</td></tr>)
            : proposals.map(p => (
              <tr key={p.id} onClick={() => setSelectedProposal(p)} className="border-b border-border hover:bg-amber/[0.03] cursor-pointer">
                <td className="p-2"><span className="text-[10px] font-bold text-cyan">{p.client_name}</span><br /><span className="text-[9px] text-textDim">{p.title}</span></td>
                <td className="p-2 text-center"><span className={`px-1.5 py-0.5 text-[7px] font-bold border rounded-sm ${getStatusColor(p.status)}`}>{p.status.toUpperCase()}</span></td>
                <td className="p-2 text-right text-[10px] font-bold text-text">{(p.total_amount || 0).toLocaleString()}</td>
                <td className="p-2 text-right text-[9px] text-textDim">{new Date(p.created_at).toLocaleDateString()}</td>
                <td className="p-2 text-right"><button onClick={e => { e.stopPropagation(); setSelectedProposal(p); }} className="p-1 text-cyan hover:text-cyan/80"><ExternalLink size={10} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selectedProposal && (<><div className="fixed inset-0 bg-black/70 z-[110]" onClick={() => setSelectedProposal(null)} /><div className="fixed right-0 top-0 h-full w-full max-w-md bg-panel border-l border-border z-[120] flex flex-col"><div className="p-3 border-b border-border flex justify-between items-center bg-[#0d0d0d]"><div><h3 className="text-[11px] font-bold text-amber">MANAGE CONTRACT</h3><p className="text-[8px] text-textDim">#{selectedProposal.id.slice(0, 8)}</p></div><button onClick={() => setSelectedProposal(null)} className="text-textDim hover:text-amber"><Trash2 size={14} /></button></div><div className="p-4 flex-1 overflow-y-auto space-y-4"><div><label className="text-[8px] text-textDim tracking-[0.15em] block mb-2">LIFECYCLE STATUS</label><div className="grid grid-cols-2 gap-1">{['draft', 'sent', 'viewed', 'signed', 'declined'].map(s => (<button key={s} onClick={() => handleUpdateStatus(selectedProposal.id, s)} className={`px-2 py-1.5 text-[7px] font-bold border rounded-sm ${selectedProposal.status === s ? getStatusColor(s) + ' border-current' : 'border-border text-textDim'}`}>{s.toUpperCase()}</button>))}</div></div><div className="border border-border bg-[#111] p-3"><div className="text-[8px] text-textDim mb-1">CLIENT</div><div className="text-[11px] font-bold text-text">{selectedProposal.client_name}</div><div className="text-[8px] text-textDim mt-2 mb-1">TOTAL VALUE</div><div className="text-[14px] font-bold text-amber">KES {(selectedProposal.total_amount || 0).toLocaleString()}</div></div>{selectedProposal.executive_summary && (<div className="border border-border bg-[#111] p-3"><div className="text-[8px] text-textDim mb-1">EXECUTIVE SUMMARY</div><div className="text-[10px] text-text">{selectedProposal.executive_summary}</div></div>)}{selectedProposal.proposed_solution && (<div className="border border-border bg-[#111] p-3"><div className="text-[8px] text-textDim mb-1">SOLUTION</div><div className="text-[10px] text-text">{selectedProposal.proposed_solution}</div></div>)}</div></div></>)}
      {isCreating && (<div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/80 p-4"><div className="bg-panel border border-border w-full max-w-2xl max-h-[90vh] flex flex-col"><div className="p-3 border-b border-border flex justify-between items-center bg-[#0d0d0d]"><h2 className="text-[11px] font-bold text-amber tracking-[0.1em]">▸ PROPOSAL COMPOSER</h2><button onClick={() => setIsCreating(false)} className="text-textDim hover:text-amber text-[14px]">✕</button></div><div className="p-4 overflow-y-auto flex-1 space-y-3"><div><label className="text-[8px] text-amber tracking-[0.1em] block mb-1">SELECT CLIENT</label><select value={selectedLead?.id || ''} onChange={e => setSelectedLead(leads.find(l => l.id === e.target.value))} className="w-full bg-[#111] border border-border text-text text-[10px] p-2 outline-none focus:border-amber"><option value="">-- SELECT LEAD --</option>{leads.map(l => <option key={l.id} value={l.id}>{l.client_name}</option>)}</select></div><div><label className="text-[8px] text-amber tracking-[0.1em] block mb-1">PROPOSAL TITLE</label><input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-[#111] border border-border text-green text-[10px] p-2 outline-none focus:border-amber" /></div><div><label className="text-[8px] text-amber tracking-[0.1em] block mb-1">EXECUTIVE SUMMARY</label><textarea value={summary} onChange={e => setSummary(e.target.value)} className="w-full bg-[#111] border border-border text-green text-[10px] p-2 outline-none focus:border-amber min-h-[60px]" /></div><div><label className="text-[8px] text-amber tracking-[0.1em] block mb-1">PROPOSED SOLUTION</label><textarea value={solution} onChange={e => setSolution(e.target.value)} className="w-full bg-[#111] border border-border text-green text-[10px] p-2 outline-none focus:border-amber min-h-[80px]" /></div><div className="grid grid-cols-2 gap-3"><div><div className="flex justify-between items-center mb-1"><label className="text-[8px] text-amber tracking-[0.1em]">SCOPE</label><button onClick={addScope} className="text-[8px] text-cyan hover:text-cyan/80">+ ADD</button></div>{scopeItems.map(item => (<div key={item.id} className="flex gap-1 mb-1"><input type="text" placeholder="Title" value={item.title} onChange={e => updateScope(item.id, 'title', e.target.value)} className="flex-1 bg-[#111] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" /><input type="text" placeholder="Desc" value={item.description} onChange={e => updateScope(item.id, 'description', e.target.value)} className="flex-[2] bg-[#111] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" /><button onClick={() => removeScope(item.id)} className="text-red px-1">✕</button></div>))}</div><div><div className="flex justify-between items-center mb-1"><label className="text-[8px] text-amber tracking-[0.1em]">TIMELINE</label><button onClick={addTimeline} className="text-[8px] text-cyan hover:text-cyan/80">+ ADD</button></div>{timelineItems.map(item => (<div key={item.id} className="flex gap-1 mb-1"><input type="text" placeholder="Phase" value={item.phase} onChange={e => updateTimeline(item.id, 'phase', e.target.value)} className="flex-1 bg-[#111] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" /><input type="text" placeholder="Duration" value={item.duration} onChange={e => updateTimeline(item.id, 'duration', e.target.value)} className="flex-[2] bg-[#111] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" /><button onClick={() => removeTimeline(item.id)} className="text-red px-1">✕</button></div>))}</div></div><div><div className="flex justify-between items-center mb-1"><label className="text-[8px] text-amber tracking-[0.1em]">INVESTMENT</label><button onClick={addItem} className="text-[8px] text-cyan hover:text-cyan/80">+ ADD</button></div>{items.map(item => (<div key={item.id} className="flex gap-1 mb-1"><input type="text" placeholder="Item" value={item.description} onChange={e => updateItem(item.id, 'description', e.target.value)} className="flex-1 bg-[#111] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" /><input type="text" placeholder="Amount (KES)" value={item.amount} onChange={e => updateItem(item.id, 'amount', e.target.value)} className="flex-[2] bg-[#111] border border-border text-[9px] text-text p-1 outline-none focus:border-amber" /><button onClick={() => removeItem(item.id)} className="text-red px-1">✕</button></div>))}<div className="text-right text-[10px] text-amber font-bold mt-1">TOTAL: KES {total.toLocaleString()}</div></div><div><label className="text-[8px] text-amber tracking-[0.1em] block mb-1">TERMS</label><textarea value={terms} onChange={e => setTerms(e.target.value)} className="w-full bg-[#111] border border-border text-green text-[10px] p-2 outline-none focus:border-amber min-h-[50px]" /></div></div><div className="p-3 border-t border-border flex justify-end gap-2 bg-[#0d0d0d]"><button onClick={() => setIsCreating(false)} className="px-4 py-1.5 text-[9px] text-textDim border border-border hover:text-text">CANCEL</button><button onClick={handleCreateProposal} disabled={loading} className="px-4 py-1.5 text-[9px] font-bold bg-amber text-black hover:bg-amber-dim disabled:opacity-50">{loading ? 'CREATING...' : 'CREATE DRAFT'}</button></div></div></div>)}
    </div>
  );
};
