import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Plus, Trash2, Banknote, Clock, CheckCircle, AlertCircle, Loader2, Download, ExternalLink } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface ProposalItem {
  id: string;
  description: string;
  amount: number;
}

interface Proposal {
  id: string;
  lead_id: string;
  client_name: string;
  client_email: string;
  title: string;
  status: 'draft' | 'sent' | 'viewed' | 'signed' | 'declined';
  total_amount: number;
  created_at: string;
  items: ProposalItem[];
  executive_summary?: string;
  problem_statement?: string;
  proposed_solution?: string;
  scope_of_work?: any[];
  timeline?: any[];
  terms?: string;
  client_logo_url?: string;
  client_pr_url?: string;
  signature_name?: string;
  signature_data?: string;
  signed_at?: string;
}

interface ProposalHubProps {
  showToast: (text: string, type: 'success' | 'error') => void;
}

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
  const [scopeItems, setScopeItems] = useState<{id: string, title: string, description: string}[]>([{ id: '1', title: 'Discovery & Analysis', description: 'Detailed requirement gathering phase.' }]);
  const [timelineItems, setTimelineItems] = useState<{id: string, phase: string, duration: string}[]>([{ id: '1', phase: 'Phase 1: Discovery', duration: 'Week 1-2' }]);
  const [terms, setTerms] = useState('Standard Tedora Limited terms apply. 50% upfront required to initialize project logistics.');

  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);

  async function fetchProposals() {
    setLoading(true);
    try {
      const { data, error: _error } = await supabase
        .from('tedora_proposals')
        .select('*, tedora_leads(client_name)')
        .order('created_at', { ascending: false });

      if (data) {
        const formatted = data.map(p => ({
          ...p,
          client_name: p.tedora_leads?.client_name || 'Unknown Client',
          items: p.content?.items || []
        }));
        setProposals(formatted);
      }
    } catch (err) {
      console.error("Fetch Proposals Error:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchLeads() {
    const { data } = await supabase.from('tedora_leads').select('id, client_name, goals, problem_statement').order('created_at', { ascending: false });
    if (data) setLeads(data);
  }

  async function handleUpdateStatus(id: string, newStatus: string) {
    const { error: _error } = await supabase
      .from('tedora_proposals')
      .update({ status: newStatus })
      .eq('id', id);

    if (!_error) {
      fetchProposals();
      if (selectedProposal?.id === id) {
        setSelectedProposal(prev => prev ? { ...prev, status: newStatus as any } : null);
      }
    }
  }


  useEffect(() => {
    fetchProposals();
    fetchLeads();
  }, []);

  if (loading && proposals.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-textMuted uppercase text-[10px] tracking-widest animate-pulse">
        Initializing Pipeline Hub...
      </div>
    );
  }

  const addItem = () => {
    setItems([...items, { id: Math.random().toString(), description: '', amount: 0 }]);
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
  };

  const updateItem = (id: string, field: 'description' | 'amount', value: any) => {
    setItems(items.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const addScope = () => setScopeItems([...scopeItems, { id: Math.random().toString(), title: '', description: '' }]);
  const removeScope = (id: string) => setScopeItems(scopeItems.filter(s => s.id !== id));
  const updateScope = (id: string, field: 'title' | 'description', value: string) => setScopeItems(scopeItems.map(s => s.id === id ? { ...s, [field]: value } : s));

  const addTimeline = () => setTimelineItems([...timelineItems, { id: Math.random().toString(), phase: '', duration: '' }]);
  const removeTimeline = (id: string) => setTimelineItems(timelineItems.filter(t => t.id !== id));
  const updateTimeline = (id: string, field: 'phase' | 'duration', value: string) => setTimelineItems(timelineItems.map(t => t.id === id ? { ...t, [field]: value } : t));

  const total = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const handleCreateProposal = async () => {
    if (!selectedLead || !selectedLead.id || !title || items.length === 0) {
      showToast('Please select a client and provide a title.', 'error');
      return;
    }
    if (total <= 0) {
      showToast('Investment total cannot be 0. Please update line items.', 'error');
      return;
    }
    setLoading(true);

    try {
      const { data: _data, error } = await supabase
        .from('tedora_proposals')
        .insert([{
          lead_id: selectedLead.id,
          title,
          executive_summary: summary,
          problem_statement: problem || selectedLead.problem_statement || '',
          proposed_solution: solution,
          scope_of_work: scopeItems,
          timeline: timelineItems,
          investment: items.map(i => ({ label: i.description, amount: Number(i.amount) || 0 })),
          terms,
          total_amount: total,
          status: 'draft',
          content: { items }
        }])
        .select()
        .single();

      if (error) throw error;
      
      showToast('Draft finalized successfully!', 'success');
      setIsCreating(false);
      fetchProposals();
      // Reset form
      setTitle('');
      setSummary('');
      setProblem('');
      setSolution('');
      setItems([{ id: '1', description: 'Discovery & Strategy', amount: 0 }]);
      setScopeItems([{ id: '1', title: 'Discovery & Analysis', description: 'Detailed requirement gathering phase.' }]);
      setTimelineItems([{ id: '1', phase: 'Phase 1: Discovery', duration: 'Week 1-2' }]);
      setTerms('Standard Tedora Limited terms apply. 50% upfront required to initialize project logistics.');
      setSelectedLead(null);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to create proposal', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'text-emerald bg-emerald/10 border-emerald/20';
      case 'sent': return 'text-indigo bg-indigo/10 border-indigo/20';
      case 'viewed': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'declined': return 'text-red-500 bg-red-500/10 border-red-500/20';
      default: return 'text-textMuted bg-white/5 border-white/10';
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-display font-bold text-white uppercase tracking-tight">Active Pipeline</h2>
          <p className="text-[10px] text-textMuted uppercase tracking-widest font-bold mt-1">Proposal Management // Contract Lifecycle</p>
        </div>
        <button 
          onClick={() => setIsCreating(true)}
          className="flex items-center gap-2 px-6 py-3 bg-indigo text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-indigo/80 transition-all shadow-lg shadow-indigo/20"
        >
          <Plus size={14} /> Draft New Proposal
        </button>
      </header>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Pipeline', value: `KES ${(proposals.reduce((s, p) => s + p.total_amount, 0) / 1000).toFixed(1)}k`, icon: Banknote, color: 'text-white' },
          { label: 'Pending Signature', value: proposals.filter(p => p.status === 'sent' || p.status === 'viewed').length, icon: Clock, color: 'text-amber-500' },
          { label: 'Closed Won', value: proposals.filter(p => p.status === 'signed').length, icon: CheckCircle, color: 'text-emerald' },
          { label: 'Drafts', value: proposals.filter(p => p.status === 'draft').length, icon: AlertCircle, color: 'text-indigo' },
        ].map((stat, i) => (
          <div key={i} className="glass-panel p-5 rounded-2xl border border-borderLight flex items-center justify-between">
            <div>
              <p className="text-[8px] font-bold text-textMuted uppercase tracking-widest mb-1">{stat.label}</p>
              <p className={`text-xl font-display font-bold ${stat.color}`}>{stat.value}</p>
            </div>
            <stat.icon size={20} className="text-textMuted/30" />
          </div>
        ))}
      </div>

      {/* Proposals List */}
      <div className="glass-panel rounded-2xl border border-borderLight overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-base/30 border-b border-borderLight text-[10px] uppercase tracking-widest text-textMuted">
              <th className="p-4 font-semibold">Client / Proposal</th>
              <th className="p-4 font-semibold text-center">Status</th>
              <th className="p-4 font-semibold text-right">Value (KES)</th>
              <th className="p-4 font-semibold text-right">Date Created</th>
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderLight">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-20 text-center"><Loader2 className="animate-spin text-indigo mx-auto" /></td>
              </tr>
            ) : proposals.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-20 text-center text-textMuted text-sm">No proposals drafted yet. Start your first contract.</td>
              </tr>
            ) : (
              proposals.map((p) => (
                <tr 
                  key={p.id} 
                  onClick={() => setSelectedProposal(p)}
                  className="hover:bg-white/[0.02] transition-colors group cursor-pointer"
                >
                  <td className="p-4">
                    <p className="text-xs font-bold text-white uppercase">{p.client_name}</p>
                    <p className="text-[10px] text-textMuted">{p.title}</p>
                  </td>
                  <td className="p-4 text-center">
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase border ${getStatusColor(p.status)}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <p className="text-xs font-bold text-white">KES {(p.total_amount || 0).toLocaleString()}</p>
                  </td>
                  <td className="p-4 text-right">
                    <p className="text-[10px] text-textMuted">{new Date(p.created_at).toLocaleDateString()}</p>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          // PDF Export Logic would go here
                        }}
                        className="p-2 text-textMuted hover:text-white hover:bg-white/5 rounded-lg transition-all"
                      >
                        <Download size={14} />
                      </button>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProposal(p);
                        }}
                        className="p-2 text-indigo hover:bg-indigo/10 rounded-lg transition-all"
                      >
                        <ExternalLink size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Proposal Management Drawer */}
      <AnimatePresence>
        {selectedProposal && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedProposal(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 h-full w-full max-w-md bg-panel border-l border-borderLight z-[120] shadow-2xl flex flex-col"
            >
              <header className="p-6 border-b border-borderLight flex justify-between items-center bg-base/30">
                <div>
                  <h3 className="text-lg font-bold text-white uppercase tracking-tight">Manage Contract</h3>
                  <p className="text-[10px] text-textMuted uppercase tracking-widest font-bold">Proposal #{selectedProposal.id.slice(0,8)}</p>
                </div>
                <button onClick={() => setSelectedProposal(null)} className="p-2 text-textMuted hover:text-white transition-colors"><Trash2 size={18} /></button>
              </header>

              <div className="p-8 flex-1 overflow-y-auto custom-scrollbar space-y-8">
                <section>
                    <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest mb-4">Current Lifecycle Status</label>
                    <div className="grid grid-cols-2 gap-2">
                        {['draft', 'sent', 'viewed', 'signed', 'declined'].map((s) => (
                            <button
                                key={s}
                                onClick={() => handleUpdateStatus(selectedProposal.id, s)}
                                className={`px-4 py-3 rounded-xl text-[8px] font-bold uppercase tracking-widest border transition-all ${selectedProposal.status === s ? getStatusColor(s) + ' border-current' : 'border-borderLight text-textMuted hover:border-white/20'}`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </section>

                <section className="glass-panel p-6 rounded-2xl border border-borderLight bg-white/[0.02]">
                    <h4 className="text-[10px] font-bold text-white uppercase tracking-widest mb-4">Contract Details</h4>
                    <div className="space-y-4">
                        <div>
                            <p className="text-[8px] font-bold text-textMuted uppercase mb-1">Client</p>
                            <p className="text-sm font-bold text-white">{selectedProposal.client_name}</p>
                        </div>
                        <div>
                            <p className="text-[8px] font-bold text-textMuted uppercase mb-1">Total Value</p>
                            <p className="text-xl font-display font-bold text-indigo">KES {(selectedProposal.total_amount || 0).toLocaleString()}</p>
                        </div>
                    </div>
                </section>

                <section className="space-y-4">
                    <h4 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Project Specifications</h4>
                    <div className="space-y-4 text-xs">
                        <div className="p-4 bg-base/30 rounded-xl border border-borderLight">
                            <p className="text-[8px] font-bold text-textMuted uppercase mb-2">Executive Summary</p>
                            <p className="text-white leading-relaxed">{selectedProposal.executive_summary || 'No summary provided.'}</p>
                        </div>
                        <div className="p-4 bg-base/30 rounded-xl border border-borderLight">
                            <p className="text-[8px] font-bold text-textMuted uppercase mb-2">The Challenge</p>
                            <p className="text-white italic">{selectedProposal.problem_statement || 'No problem statement provided.'}</p>
                        </div>
                        <div className="p-4 bg-base/30 rounded-xl border border-borderLight">
                            <p className="text-[8px] font-bold text-textMuted uppercase mb-2">Our Solution</p>
                            <p className="text-white">{selectedProposal.proposed_solution || 'No solution details provided.'}</p>
                        </div>
                    </div>
                </section>

                {selectedProposal.scope_of_work && selectedProposal.scope_of_work.length > 0 && (
                    <section className="space-y-4">
                        <h4 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Scope of Work</h4>
                        <div className="space-y-3">
                            {selectedProposal.scope_of_work.map((s, i) => (
                                <div key={i} className="p-4 bg-base/30 rounded-xl border border-borderLight">
                                    <p className="text-[10px] font-bold text-white mb-1">{s.title}</p>
                                    <p className="text-[10px] text-textMuted">{s.description}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {selectedProposal.timeline && selectedProposal.timeline.length > 0 && (
                    <section className="space-y-4">
                        <h4 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Timeline & Milestones</h4>
                        <div className="space-y-2">
                            {selectedProposal.timeline.map((t, i) => (
                                <div key={i} className="flex justify-between items-center p-3 bg-base/30 rounded-xl border border-borderLight">
                                    <span className="text-[10px] text-white font-bold">{t.phase}</span>
                                    <span className="text-[10px] text-indigo">{t.duration}</span>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                <section className="space-y-4">
                    <h4 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Investment Breakdown</h4>
                    <div className="space-y-2">
                        {selectedProposal.items?.map((item, i) => (
                            <div key={i} className="flex justify-between items-center p-3 bg-base/50 rounded-xl border border-borderLight">
                                <span className="text-xs text-white">{item.description}</span>
                                <span className="text-xs font-bold text-white">KES {(item.amount || 0).toLocaleString()}</span>
                            </div>
                        ))}
                    </div>
                </section>

                {selectedProposal.terms && (
                    <section className="space-y-4">
                        <h4 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Terms & Conditions</h4>
                        <div className="p-4 bg-base/30 rounded-xl border border-borderLight">
                            <p className="text-[10px] text-textMuted whitespace-pre-line">{selectedProposal.terms}</p>
                        </div>
                    </section>
                )}

                {(selectedProposal.client_logo_url || selectedProposal.client_pr_url) && (
                    <section className="glass-panel p-6 rounded-2xl border border-emerald/20 bg-emerald/5">
                        <h4 className="text-[10px] font-bold text-emerald uppercase tracking-widest mb-4">Client-Provided Assets</h4>
                        <div className="space-y-4">
                            {selectedProposal.client_logo_url && (
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-white rounded-lg overflow-hidden flex items-center justify-center border border-white/10">
                                        <img src={selectedProposal.client_logo_url} alt="Client Logo" className="max-w-full max-h-full object-contain" />
                                    </div>
                                    <div>
                                        <p className="text-[8px] font-bold text-emerald uppercase">Official Logo</p>
                                        <p className="text-[10px] text-emerald/80">Uploaded by client during signing</p>
                                    </div>
                                </div>
                            )}
                            {selectedProposal.client_pr_url && (
                                <a 
                                    href={selectedProposal.client_pr_url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-between p-3 bg-white/10 rounded-xl border border-white/10 hover:bg-white/20 transition-all group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-indigo/20 text-indigo rounded-lg"><ExternalLink size={14} /></div>
                                        <span className="text-xs text-white">Product Requirement (PR)</span>
                                    </div>
                                    <Download size={14} className="text-textMuted group-hover:text-white transition-colors" />
                                </a>
                            )}
                        </div>
                    </section>
                )}
                {(selectedProposal.signature_data || selectedProposal.signature_name) && (
                    <section className="glass-panel p-6 rounded-2xl border border-indigo/20 bg-indigo/5">
                        <h4 className="text-[10px] font-bold text-indigo uppercase tracking-widest mb-4">Digital Authorization</h4>
                        <div className="space-y-4">
                            <div className="bg-white/80 p-4 rounded-xl flex items-center justify-center border border-indigo/10">
                                <img src={selectedProposal.signature_data} alt="Client Signature" className="max-h-16 grayscale invert mix-blend-multiply" />
                            </div>
                            <div className="flex justify-between items-center text-[10px]">
                                <span className="text-textMuted uppercase font-bold tracking-widest">Signatory</span>
                                <span className="text-white font-bold">{selectedProposal.signature_name}</span>
                            </div>
                            <div className="flex justify-between items-center text-[10px]">
                                <span className="text-textMuted uppercase font-bold tracking-widest">Date Signed</span>
                                <span className="text-white font-bold">
                                    {selectedProposal.signed_at ? new Date(selectedProposal.signed_at).toLocaleDateString() : 'N/A'}
                                </span>
                            </div>
                        </div>
                    </section>
                )}
              </div>

              <footer className="p-6 border-t border-borderLight flex flex-col sm:flex-row gap-4">
                  <div className="flex flex-1 gap-2">
                    {selectedProposal.status !== 'signed' && (
                        <button 
                            onClick={async () => {
                                setLoading(true);
                                try {
                                    await supabase.functions.invoke('send-proposal', {
                                        body: { 
                                            proposalId: selectedProposal.id, 
                                            type: 'nudge' 
                                        }
                                    });
                                    showToast('Status Nudge Dispatched!', 'success');
                                } catch (err) {
                                    showToast('Failed to send nudge.', 'error');
                                } finally {
                                    setLoading(false);
                                }
                            }}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-amber/10 border border-amber/20 text-amber text-[10px] font-bold uppercase rounded-xl hover:bg-amber/20 transition-all"
                        >
                            <Clock size={14} /> Send Nudge
                        </button>
                    )}
                    <button 
                        onClick={async () => {
                            const hostUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://tedoraltd.com';
                            const url = `${hostUrl}/proposal.html?id=${selectedProposal.id}`;
                            navigator.clipboard.writeText(url);
                            handleUpdateStatus(selectedProposal.id, 'sent');
                            showToast('Client Link Copied!', 'success');
                        }}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase rounded-xl hover:bg-white/10 transition-all"
                    >
                        <ExternalLink size={14} /> Copy Link
                    </button>
                    <button 
                        onClick={() => {
                            showToast('Preparing PDF... Select "Save as PDF" in the print dialog.', 'success');
                            setTimeout(() => window.print(), 500);
                        }}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase rounded-xl hover:bg-white/10 transition-all"
                    >
                        <Download size={14} /> Export PDF
                    </button>
                  </div>
                  <button 
                    onClick={async () => {
                        setLoading(true);
                        try {
                            const hostUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://tedoraltd.com';
                            const { error } = await supabase.functions.invoke('send-proposal', {
                                body: { 
                                    proposalId: selectedProposal.id, 
                                    leadId: selectedProposal.lead_id,
                                    email: selectedProposal.client_email,
                                    name: selectedProposal.client_name,
                                    hostUrl
                                }
                            });
                            if (error) throw error;
                            handleUpdateStatus(selectedProposal.id, 'sent');
                            showToast('Official Proposal Dispatched!', 'success');
                        } catch (err: any) {
                            showToast('Function Delay: Please use manual contact.', 'error');
                        } finally {
                            setLoading(false);
                        }
                    }}
                    className="flex-1 sm:flex-[1.5] flex items-center justify-center gap-2 px-4 py-3 bg-indigo text-white text-[10px] font-bold uppercase rounded-xl hover:bg-indigo/80 transition-all shadow-lg shadow-indigo/20"
                  >
                    {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Official Send
                  </button>
              </footer>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Create Proposal Modal */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-panel border border-borderLight rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              <header className="p-6 border-b border-borderLight flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold text-white uppercase tracking-tight">Compose Proposal</h3>
                  <p className="text-[10px] text-textMuted uppercase tracking-widest font-bold">New Contract Specification</p>
                </div>
                <button onClick={() => setIsCreating(false)} className="text-textMuted hover:text-white transition-colors">Close</button>
              </header>

              <div className="p-8 overflow-y-auto flex-1 custom-scrollbar space-y-8">
                {/* Lead Selection */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Select Client</label>
                        <select 
                            onChange={(e) => {
                                const lead = leads.find(l => l.id === e.target.value);
                                setSelectedLead(lead);
                                if (lead) setProblem(lead.problem_statement || '');
                            }}
                            className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo"
                        >
                            <option value="">Select a lead...</option>
                            {leads.map(l => <option key={l.id} value={l.id}>{l.client_name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-4">
                        <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Proposal Title</label>
                        <input 
                            type="text" 
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Website Overhaul"
                            className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo"
                        />
                    </div>
                </div>

                <div className="space-y-4">
                  <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Executive Summary</label>
                  <textarea 
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    rows={3}
                    placeholder="Brief overview of the project and its value..."
                    className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">The Challenge (Problem)</label>
                        <textarea 
                            value={problem}
                            onChange={(e) => setProblem(e.target.value)}
                            rows={4}
                            placeholder="Describe the client's current pain points..."
                            className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo resize-none"
                        />
                    </div>
                    <div className="space-y-4">
                        <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Our Solution</label>
                        <textarea 
                            value={solution}
                            onChange={(e) => setSolution(e.target.value)}
                            rows={4}
                            placeholder="How we will solve these challenges..."
                            className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo resize-none"
                        />
                    </div>
                </div>

                {/* Scope of Work */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Scope of Work</label>
                    <button onClick={addScope} className="text-indigo hover:text-white text-[10px] font-bold uppercase flex items-center gap-1 transition-colors">
                      <Plus size={14} /> Add Deliverable
                    </button>
                  </div>
                  <div className="space-y-3">
                    {scopeItems.map((s) => (
                      <div key={s.id} className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start p-4 bg-base/50 rounded-xl border border-borderLight">
                        <input 
                          type="text" 
                          value={s.title}
                          onChange={(e) => updateScope(s.id, 'title', e.target.value)}
                          placeholder="Deliverable Title"
                          className="w-full bg-base border border-borderLight rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-indigo"
                        />
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            value={s.description}
                            onChange={(e) => updateScope(s.id, 'description', e.target.value)}
                            placeholder="Deliverable Description"
                            className="flex-1 bg-base border border-borderLight rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-indigo"
                          />
                          <button onClick={() => removeScope(s.id)} className="text-textMuted hover:text-red-500"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Timeline */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Timeline & Milestones</label>
                    <button onClick={addTimeline} className="text-indigo hover:text-white text-[10px] font-bold uppercase flex items-center gap-1 transition-colors">
                      <Plus size={14} /> Add Phase
                    </button>
                  </div>
                  <div className="space-y-3">
                    {timelineItems.map((t) => (
                      <div key={t.id} className="flex gap-3 items-start p-4 bg-base/50 rounded-xl border border-borderLight">
                        <input 
                          type="text" 
                          value={t.phase}
                          onChange={(e) => updateTimeline(t.id, 'phase', e.target.value)}
                          placeholder="e.g. Phase 1: Planning"
                          className="flex-[2] bg-base border border-borderLight rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-indigo"
                        />
                        <input 
                          type="text" 
                          value={t.duration}
                          onChange={(e) => updateTimeline(t.id, 'duration', e.target.value)}
                          placeholder="e.g. Week 1-2"
                          className="flex-1 bg-base border border-borderLight rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-indigo"
                        />
                        <button onClick={() => removeTimeline(t.id)} className="p-2 text-textMuted hover:text-red-500"><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Line Items */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Investment & Pricing</label>
                    <button onClick={addItem} className="text-indigo hover:text-white text-[10px] font-bold uppercase flex items-center gap-1 transition-colors">
                      <Plus size={14} /> Add Item
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div key={item.id} className="flex gap-3 items-start">
                        <div className="flex-1">
                          <input 
                            type="text" 
                            value={item.description}
                            onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                            placeholder="Item Description"
                            className="w-full bg-base border border-borderLight rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-indigo"
                          />
                        </div>
                        <div className="w-32">
                          <input 
                            type="number" 
                            value={item.amount}
                            onChange={(e) => updateItem(item.id, 'amount', e.target.value)}
                            placeholder="KES"
                            className="w-full bg-base border border-borderLight rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-indigo text-right"
                          />
                        </div>
                        <button onClick={() => removeItem(item.id)} className="p-2 text-textMuted hover:text-red-500"><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Terms & Conditions */}
                <div className="space-y-4">
                  <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Terms & Conditions</label>
                  <textarea 
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    rows={3}
                    placeholder="Enter project terms, payment schedules, etc..."
                    className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-indigo resize-none"
                  />
                </div>
              </div>

              <footer className="p-6 bg-base/50 border-t border-borderLight flex justify-between items-center">
                <div>
                  <p className="text-[8px] font-bold text-textMuted uppercase tracking-widest">Total Value</p>
                  <p className="text-xl font-display font-bold text-white">KES {(total || 0).toLocaleString()}</p>
                </div>
                <div className="flex gap-4">
                  <button onClick={() => setIsCreating(false)} className="px-6 py-3 text-[10px] font-bold text-textMuted uppercase tracking-widest hover:text-white transition-colors">Discard</button>
                  <button 
                    onClick={handleCreateProposal}
                    disabled={loading || !selectedLead || !title}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-emerald/80 transition-all shadow-lg shadow-emerald/20 disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />} 
                    Finalize Draft
                  </button>
                </div>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
