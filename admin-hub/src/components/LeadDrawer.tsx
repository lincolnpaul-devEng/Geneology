import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Mail, MessageSquare, Cpu, History, PlusCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface LeadDrawerProps {
  lead: any | null;
  onClose: () => void;
  onUpdate: () => void;
  showToast: (text: string, type: 'success' | 'error') => void;
}

export const LeadDrawer: React.FC<LeadDrawerProps> = ({ lead, onClose, onUpdate, showToast }) => {
  const [interactions, setInteractions] = useState<any[]>([]);
  const [newNote, setNewNote] = useState('');
  const [logType, setLogType] = useState('note');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lead) {
      fetchInteractions();
    }
  }, [lead]);

  const fetchInteractions = async () => {
    if (!lead) return;
    const { data } = await supabase
      .from('tedora_interactions')
      .select('*')
      .eq('lead_id', lead.id)
      .order('created_at', { ascending: false });
    if (data) setInteractions(data);
  };

  const handleLogInteraction = async () => {
    if (!newNote || !lead) return;
    const { error } = await supabase.from('tedora_interactions').insert({
      lead_id: lead.id,
      type: logType,
      notes: newNote
    });

    if (!error) {
      setNewNote('');
      fetchInteractions();
      onUpdate();
    }
  };

  if (!lead) return null;

  const intel = lead.lead_intelligence?.[0] || {};

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="relative w-full max-w-xl bg-panel border-l border-borderLight h-full shadow-2xl flex flex-col"
      >
        <div className="p-6 border-b border-borderLight flex justify-between items-center bg-base/30">
          <div>
            <h2 className="text-xl font-display font-bold text-white uppercase tracking-tight">{lead.client_name}</h2>
            <p className="text-[10px] text-textMuted uppercase tracking-widest font-bold">{lead.company_name || 'Individual Entity'}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <X size={20} className="text-textMuted" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* AI Intelligence Header */}
          <div className="glass-panel p-5 rounded-xl border border-indigo/30 bg-indigo/5">
            <div className="flex items-center gap-2 mb-4 text-indigo">
              <Cpu size={16} />
              <span className="text-[10px] font-bold uppercase tracking-widest">Lead Assessment</span>
            </div>
            <p className="text-sm text-textMain leading-relaxed mb-4">
              {intel.top_contributing_factors?.length > 0 
                ? `Our assessment identifies this as a ${intel.priority_label} lead based on ${intel.top_contributing_factors.join(', ')}.`
                : "Awaiting final assessment of the lead's requirements."}
            </p>
            <div className="flex flex-wrap gap-2">
              {(lead.tech_stack || []).map((tech: string) => (
                <span key={tech} className="px-2 py-0.5 bg-indigo/10 border border-indigo/20 rounded text-[10px] font-bold text-indigo uppercase">
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Contact Profile */}
          <div className="space-y-4">
            <h3 className="text-[10px] font-bold text-textMuted uppercase tracking-widest border-b border-borderLight pb-2">Contact Profile</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-base/30 p-3 rounded-lg border border-borderLight">
                <p className="text-[8px] font-bold text-textMuted uppercase mb-1">Email Address</p>
                <p className="text-xs text-white font-mono">{lead.client_email}</p>
              </div>
              <div className="bg-base/30 p-3 rounded-lg border border-borderLight">
                <p className="text-[8px] font-bold text-textMuted uppercase mb-1">Phone / WhatsApp</p>
                <p className="text-xs text-white font-mono">{lead.phone || 'Not Provided'}</p>
              </div>
            </div>
          </div>

          {/* Project Details */}
          <div className="space-y-4">
            <h3 className="text-[10px] font-bold text-textMuted uppercase tracking-widest border-b border-borderLight pb-2">Client Requirements</h3>
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-indigo font-bold text-[10px] uppercase mb-1">Project Goal</p>
                <p className="text-textMain">{lead.goals || 'No goals specified'}</p>
              </div>
              <div>
                <p className="text-indigo font-bold text-[10px] uppercase mb-1">Client Challenges</p>
                <p className="text-textMain">{lead.problem_statement || 'No challenges provided'}</p>
              </div>
            </div>
          </div>

          {/* Interaction Timeline */}
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-borderLight pb-2">
              <h3 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Interaction Timeline</h3>
              <History size={14} className="text-textMuted" />
            </div>
            
            <div className="space-y-4">
              {/* Log Input */}
              <div className="bg-base/50 p-4 rounded-lg border border-borderLight">
                <div className="flex gap-2 mb-3">
                  {['note', 'email', 'call', 'wa'].map(t => (
                    <button 
                      key={t}
                      onClick={() => setLogType(t)}
                      className={`px-2 py-1 text-[10px] font-bold uppercase rounded border transition-all ${logType === t ? 'bg-indigo border-indigo text-white' : 'border-borderLight text-textMuted hover:border-textMuted'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Log activity or note..."
                    className="flex-1 bg-base border border-borderLight rounded px-3 py-2 text-xs text-textMain outline-none focus:border-indigo"
                  />
                  <button onClick={handleLogInteraction} className="text-indigo hover:text-indigo/80">
                    <PlusCircle size={20} />
                  </button>
                </div>
              </div>

              {/* History Items */}
              <div className="space-y-4">
                {interactions.map((item) => (
                  <div key={item.id} className="relative pl-6 border-l border-borderLight">
                    <div className="absolute left-[-5px] top-1 w-2.5 h-2.5 rounded-full bg-borderLight" />
                    <div className="flex justify-between text-[10px] text-textMuted font-bold uppercase tracking-widest mb-1">
                      <span>{item.type}</span>
                      <span>{new Date(item.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-textMain">{item.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="p-6 border-t border-borderLight bg-base/30 grid grid-cols-2 gap-4">
          <button 
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              try {
                const hostUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : 'https://tedoraltd.com';
                const { error } = await supabase.functions.invoke('send-proposal', {
                  body: { 
                    leadId: lead.id,
                    email: lead.client_email,
                    name: lead.client_name,
                    isOutreach: true,
                    hostUrl
                  }
                });
                if (error) throw error;
                // Log the interaction
                await supabase.from('tedora_interactions').insert({
                  lead_id: lead.id,
                  type: 'email',
                  notes: `Official outreach email dispatched to ${lead.client_email} via backend.`
                });
                fetchInteractions();
                showToast('Official Email Dispatched!', 'success');
              } catch (err: any) {
                console.error(err);
                showToast('Function Delay: Please use manual contact.', 'error');
              } finally {
                setLoading(false);
              }
            }}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-indigo text-white text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-indigo/80 transition-all shadow-lg shadow-indigo/20 disabled:opacity-50"
          >
            {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Mail size={14} />} 
            Official Send
          </button>
          <button 
            onClick={() => {
              const waUrl = `https://wa.me/${lead.phone?.replace(/[^0-9]/g,'')}`;
              window.open(waUrl, '_blank');
            }}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-emerald text-white text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-emerald/80 transition-all shadow-lg shadow-emerald/20"
          >
            <MessageSquare size={14} /> Send WhatsApp
          </button>
        </div>
      </motion.div>
    </div>
  );
};
