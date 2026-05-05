import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { motion } from 'framer-motion';

interface ScheduleModalProps {
  lead: any;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ScheduleModal: React.FC<ScheduleModalProps> = ({ lead, isOpen, onClose, onSuccess }) => {
  const [scheduledTime, setScheduledTime] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    if (!scheduledTime) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('tedora_leads')
        .update({ 
          scheduled_call: scheduledTime, 
          status: 'scheduled' 
        })
        .eq('id', lead.id);

      if (error) throw error;
      onSuccess();
      onClose();
    } catch (err: any) {
      alert(err.message || 'API Error updating pipeline status');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !lead) return null;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center glass-panel p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-panel border border-borderLight rounded-xl w-full max-w-md p-8 shadow-2xl"
      >
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-full bg-indigo/20 text-indigo flex items-center justify-center mx-auto mb-4 border border-indigo/30">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
          </div>
          <h2 className="font-display text-xl font-bold text-white mb-2 uppercase tracking-tight">Sync Scheduling</h2>
          <p className="text-xs text-textMuted">Coordinate deep-dive session with {lead.client_name}</p>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-[10px] font-bold text-textMuted mb-2 uppercase tracking-widest">Select Synchronization Window</label>
            <input 
              type="datetime-local" 
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="w-full bg-base border border-borderLight rounded-lg p-3 text-textMain focus:border-indigo outline-none transition-colors"
            />
          </div>

          <div className="flex gap-3">
            <button 
              onClick={onClose}
              className="flex-1 px-4 py-2 text-xs font-bold text-textMuted hover:text-white uppercase tracking-wider transition-colors border border-borderLight rounded-lg"
            >
              Abort
            </button>
            <button 
              onClick={handleConfirm}
              disabled={loading || !scheduledTime}
              className="flex-1 px-4 py-2 text-xs font-bold bg-indigo hover:bg-indigo/80 text-white rounded-lg transition-all shadow-lg shadow-indigo/20 disabled:opacity-50 uppercase tracking-widest"
            >
              {loading ? 'Processing...' : 'Confirm Sync'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
