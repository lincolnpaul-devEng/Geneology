import React, { useState } from 'react';
import { supabase } from '../supabaseClient';

interface Props { lead: any; isOpen: boolean; onClose: () => void; onSuccess: () => void; }

export const ScheduleModal: React.FC<Props> = ({ lead, isOpen, onClose, onSuccess }) => {
  const [scheduledTime, setScheduledTime] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    if (!scheduledTime) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('tedora_leads').update({ scheduled_call: scheduledTime, status: 'scheduled' }).eq('id', lead.id);
      if (error) throw error;
      onSuccess(); onClose();
    } catch (err: any) { alert(err.message || 'Error'); } finally { setLoading(false); }
  };

  if (!isOpen || !lead) return null;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/80 p-4">
      <div className="bg-panel border border-border w-full max-w-sm p-5">
        <div className="text-center mb-4">
          <div className="text-[20px] mb-2">📅</div>
          <h2 className="text-[12px] font-bold text-amber tracking-[0.15em]">SCHEDULE DISCOVERY</h2>
          <p className="text-[9px] text-textDim mt-1">Coordinate session with {lead.client_name}</p>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-[8px] text-textDim tracking-[0.15em] block mb-1">SELECT DATE/TIME</label>
            <input type="datetime-local" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)}
              className="w-full bg-[#111] border border-border text-green text-[10px] p-2 outline-none focus:border-amber" />
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="flex-1 px-3 py-1.5 text-[9px] text-textDim border border-border hover:text-text">CANCEL</button>
            <button onClick={handleConfirm} disabled={loading || !scheduledTime}
              className="flex-1 px-3 py-1.5 text-[9px] font-bold bg-amber text-black hover:bg-amber-dim disabled:opacity-50">
              {loading ? '...' : 'CONFIRM'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
