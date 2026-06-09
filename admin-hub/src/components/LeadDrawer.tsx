import React, { useState, useEffect } from 'react';
import { X, Mail, MessageSquare, Cpu, History, PlusCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface LeadDrawerProps { lead: any | null; onClose: () => void; onUpdate: () => void; showToast: (text: string, type: 'success' | 'error') => void; }

export const LeadDrawer: React.FC<LeadDrawerProps> = ({ lead, onClose, onUpdate, showToast }) => {
  const [interactions, setInteractions] = useState<any[]>([]);
  const [newNote, setNewNote] = useState('');
  const [logType, setLogType] = useState('note');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (lead) fetchInteractions(); }, [lead]);

  const fetchInteractions = async () => {
    if (!lead) return;
    const { data } = await supabase.from('tedora_interactions').select('*').eq('lead_id', lead.id).order('created_at', { ascending: false });
    if (data) setInteractions(data);
  };

  const handleLogInteraction = async () => {
    if (!newNote || !lead) return;
    const { error } = await supabase.from('tedora_interactions').insert({ lead_id: lead.id, type: logType, notes: newNote });
    if (!error) { setNewNote(''); fetchInteractions(); onUpdate(); }
  };

  if (!lead) return null;
  const intel = lead.lead_intelligence?.[0] || {};

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-panel border-l border-border h-full flex flex-col">
        <div className="p-4 border-b border-border flex justify-between items-center bg-[#0d0d0d]">
          <div>
            <h2 className="text-[12px] font-bold text-amber tracking-[0.1em]">{lead.client_name}</h2>
            <p className="text-[8px] text-textDim tracking-[0.15em]">{lead.company_name || 'Individual'}</p>
          </div>
          <button onClick={onClose} className="p-1 text-textDim hover:text-amber"><X size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="border border-cyan/20 bg-cyan/5 p-3">
            <div className="flex items-center gap-1.5 mb-2 text-cyan text-[8px] font-bold tracking-[0.15em]"><Cpu size={10} /> LEAD ASSESSMENT</div>
            <p className="text-[10px] text-text leading-relaxed">
              {intel.top_contributing_factors?.length > 0
                ? `${intel.priority_label} lead based on ${intel.top_contributing_factors.join(', ')}.`
                : 'Awaiting assessment.'}
            </p>
          </div>

          <div>
            <h3 className="text-[8px] font-bold text-textDim tracking-[0.15em] border-b border-border pb-1 mb-2">CONTACT PROFILE</h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#111] p-2 border border-border">
                <p className="text-[7px] text-textDim">EMAIL</p>
                <p className="text-[10px] text-green font-mono">{lead.client_email}</p>
              </div>
              <div className="bg-[#111] p-2 border border-border">
                <p className="text-[7px] text-textDim">PHONE</p>
                <p className="text-[10px] text-green font-mono">{lead.phone || 'N/A'}</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-[8px] font-bold text-textDim tracking-[0.15em] border-b border-border pb-1 mb-2">REQUIREMENTS</h3>
            <div className="space-y-2 text-[10px]">
              <div><span className="text-amber">GOAL:</span> <span className="text-text">{lead.goals || 'N/A'}</span></div>
              <div><span className="text-amber">CHALLENGE:</span> <span className="text-text">{lead.problem_statement || 'N/A'}</span></div>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center border-b border-border pb-1 mb-2">
              <h3 className="text-[8px] font-bold text-textDim tracking-[0.15em]">INTERACTION LOG</h3>
              <History size={10} className="text-textDim" />
            </div>
            <div className="bg-[#111] p-2 border border-border mb-2">
              <div className="flex gap-1 mb-2">
                {['note', 'email', 'call', 'wa'].map(t => (
                  <button key={t} onClick={() => setLogType(t)}
                    className={`px-1.5 py-0.5 text-[7px] font-bold border rounded-sm ${logType === t ? 'border-amber text-amber bg-amber/10' : 'border-border text-textDim'}`}>
                    {t.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                <input type="text" value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Log activity..."
                  className="flex-1 bg-[#0a0a0a] border border-border px-2 py-1 text-[10px] text-green outline-none focus:border-amber" />
                <button onClick={handleLogInteraction} className="text-amber hover:text-amber-dim"><PlusCircle size={14} /></button>
              </div>
            </div>
            {interactions.map(item => (
              <div key={item.id} className="relative pl-4 border-l border-border mb-2">
                <div className="absolute left-[-4px] top-1 w-1.5 h-1.5 rounded-full bg-border" />
                <div className="flex justify-between text-[8px] text-textDim font-bold tracking-[0.1em]">
                  <span>{item.type.toUpperCase()}</span>
                  <span>{new Date(item.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-[10px] text-text">{item.notes}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3 border-t border-border bg-[#0d0d0d] grid grid-cols-2 gap-2">
          <button disabled={loading} onClick={async () => {
            setLoading(true);
            try {
              const hostUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://tedoraltd.com';
              const { error } = await supabase.functions.invoke('send-proposal', { body: { leadId: lead.id, email: lead.client_email, name: lead.client_name, isOutreach: true, hostUrl } });
              if (error) throw error;
              await supabase.from('tedora_interactions').insert({ lead_id: lead.id, type: 'email', notes: `Outreach dispatched to ${lead.client_email}` });
              fetchInteractions();
              showToast('EMAIL DISPATCHED', 'success');
            } catch (err: any) {
              showToast('DISPATCH FAILED: ' + err.message, 'error');
            } finally { setLoading(false); }
          }} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-amber text-black text-[8px] font-bold tracking-[0.1em] hover:bg-amber-dim disabled:opacity-50">
            {loading ? '...' : <><Mail size={10} /> OFFICIAL SEND</>}
          </button>
          <button onClick={() => window.open(`https://wa.me/${lead.phone?.replace(/[^0-9]/g, '')}`, '_blank')}
            className="flex items-center justify-center gap-1.5 px-3 py-2 border border-green-dim text-green text-[8px] font-bold tracking-[0.1em] hover:bg-green/10">
            <MessageSquare size={10} /> WHATSAPP
          </button>
        </div>
      </div>
    </div>
  );
};
