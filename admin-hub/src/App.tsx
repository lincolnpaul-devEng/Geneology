import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabaseClient';
import { isUserAdmin } from './auth';
import { AuthOverlay } from './components/AuthOverlay';
import { DataTable } from './components/DataTable';
import { LeadDrawer } from './components/LeadDrawer';
import { AnalyticsHub } from './components/AnalyticsHub';
import { EmptyState } from './components/EmptyState';
import { SettingsView } from './components/SettingsView';
import { HiringView } from './components/HiringView';
import { EarningsView } from './components/EarningsView';
import { ProposalHub } from './components/ProposalHub';
import { ProposalModal } from './components/ProposalModal';
import { ScheduleModal } from './components/ScheduleModal';

export default function App() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'intel' | 'earnings' | 'pipeline' | 'settings' | 'hiring'>('intel');
  const [session, setSession] = useState<any>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [, setAdminData] = useState<any>(null);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [cmdInput, setCmdInput] = useState('');
  const [clock, setClock] = useState('');
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [isProposalOpen, setIsProposalOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortField] = useState('created_at');
  const sortOrder = 'desc';

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-US', { hour12: false }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }
  }, [toast]);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => handleAuthStateChange(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => handleAuthStateChange(session));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isAuthorized) { fetchLeads(); fetchVelocity(); }
  }, [isAuthorized, activeFilter, sortField, sortOrder]);

  const refreshAdminData = async (userEmail?: string) => {
    const email = userEmail || session?.user?.email;
    if (!email) return;
    try {
      const { data, error } = await supabase.from('tedora_admins').select('*').eq('email', email).maybeSingle();
      if (error) throw error;
      if (data) { setAdminData(data); }
      else {
        const { data: newData } = await supabase.from('tedora_admins').insert([{ email, role: 'admin', admin_name: email.split('@')[0] }]).select().single();
        if (newData) setAdminData(newData);
      }
    } catch (err) { console.error("Failed to fetch admin data:", err); }
  };

  const handleAuthStateChange = async (sess: any) => {
    setSession(sess);
    if (sess) {
      setAuthChecking(true);
      const { isAuthorized: auth } = await isUserAdmin(sess.user.email);
      setIsAuthorized(auth);
      if (auth) await refreshAdminData(sess.user.email);
      setAuthChecking(false);
    } else { setIsAuthorized(false); setAdminData(null); setAuthChecking(false); }
  };

  const fetchLeads = async () => {
    setLoading(true);
    let query = supabase.from('tedora_leads').select('*, lead_intelligence(ai_score, priority_label, top_contributing_factors)');
    if (activeFilter !== 'all') query = query.eq('status', activeFilter);
    query = query.order(sortField, { ascending: false });
    const { data, error } = await query;
    if (!error && data) setLeads(data);
    setLoading(false);
  };

  const fetchVelocity = async () => {
    await supabase.from('pipeline_velocity').select('*').single();
  };

  const handleDeleteLead = async (leadId: string) => {
    if (!confirm('Delete this lead permanently?')) return;
    const { error } = await supabase.from('tedora_leads').delete().eq('id', leadId);
    if (!error) {
      showToast('Lead deleted', 'success');
      fetchLeads();
    } else {
      showToast('Failed to delete lead', 'error');
    }
  };

  const handleSignOut = async () => { await supabase.auth.signOut(); window.location.reload(); };

  const handleCmd = (cmd: string) => {
    const c = cmd.trim().toUpperCase();
    if (c === 'LEADS' || c === 'PIPELINE' || c === 'OVERVIEW' || c === 'DASHBOARD' || c === 'F1') setActiveTab('intel');
    else if (c === 'EARNINGS' || c === 'REVENUE' || c === 'F2') setActiveTab('earnings');
    else if (c === 'ANALYTICS' || c === 'CAMPAIGNS') setActiveTab('earnings');
    else if (c === 'PROPOSALS' || c === 'PROPOSAL' || c === 'F3') setActiveTab('pipeline');
    else if (c === 'SETTINGS' || c === 'SYSTEM' || c === 'F4') setActiveTab('settings');
    else if (c === 'HIRING' || c === 'HIRE' || c === 'APPLICATIONS' || c === 'F6') setActiveTab('hiring');
    else if (c === 'REFRESH' || c === 'F5') fetchLeads();
    else if (c === 'HELP' || c === '?') showToast('CMDS: LEADS PROPOSALS SETTINGS REFRESH HELP', 'success');
    else if (c) showToast(`UNKNOWN COMMAND: ${c}`, 'error');
    setCmdInput('');
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'F1') { e.preventDefault(); setActiveTab('intel'); }
      if (e.key === 'F2') { e.preventDefault(); setActiveTab('earnings'); }
      if (e.key === 'F3') { e.preventDefault(); setActiveTab('pipeline'); }
      if (e.key === 'F4') { e.preventDefault(); setActiveTab('settings'); }
      if (e.key === 'F6') { e.preventDefault(); setActiveTab('hiring'); }
      if (e.key === 'F5') { e.preventDefault(); fetchLeads(); }
      if (e.key === 'F10') { e.preventDefault(); handleSignOut(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const stats = (() => {
    const s = { total: leads.length, newLeads: 0, pipelineValue: 0, winRate: 0, velocityPerc: 0 };
    let won = 0;
    leads.forEach(l => {
      if (l.status === 'new') s.newLeads++;
      if (l.status === 'signed' || l.status === 'completed') won++;
      if (l.status !== 'completed' && l.status !== 'signed') {
        const nums = (l.budget_range || '').match(/\d+/g);
        if (nums) s.pipelineValue += parseInt(nums[nums.length - 1]) * ((l.budget_range || '').toLowerCase().includes('m') ? 1000000 : (l.budget_range || '').toLowerCase().includes('k') ? 1000 : 1);
      }
    });
    s.winRate = leads.length > 0 ? Math.round((won / leads.length) * 100) : 0;
    return s;
  })();

  const newCount = leads.filter(l => l.status === 'new').length;
  const pipeVal = leads.reduce((sum, l) => { const n = (l.budget_range || '').match(/\d+/g); return sum + (n ? parseInt(n[n.length - 1]) || 0 : 0); }, 0);

  if (authChecking) {
    return (
      <div className="h-screen w-full bg-base flex items-center justify-center">
        <div className="text-textDim text-[10px] uppercase tracking-[0.3em] animate-pulse">[ CONNECTING TO TERMINAL... ]</div>
      </div>
    );
  }

  if (!session || !isAuthorized) return <AuthOverlay />;

  return (
    <div className="flex flex-col h-screen w-full bg-base text-text overflow-hidden">
      <div className="h-7 bg-[#1a0a00] border-b border-amber-dim flex items-center overflow-hidden flex-shrink-0">
        <div className="bg-amber text-black font-bold px-3 h-full flex items-center text-[9px] tracking-[0.2em] flex-shrink-0 z-10">LIVE</div>
        <div className="flex whitespace-nowrap pl-4" style={{ animation: 'ticker 30s linear infinite' }}>
          <span className="text-amber text-[10px] px-6">▲ TEDORA TERMINAL v2.0 ONLINE</span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">DB: <span className="text-green">CONNECTED</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">SYNC: <span className="text-green">{clock}</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">NEW LEADS: <span className="text-green">{newCount}</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">PIPELINE: <span className="text-green">KES {pipeVal >= 1000000 ? (pipeVal/1000000).toFixed(1)+'M' : (pipeVal/1000).toFixed(0)+'K'}</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">▲ TEDORA TERMINAL v2.0 ONLINE</span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">DB: <span className="text-green">CONNECTED</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">SYNC: <span className="text-green">{clock}</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">NEW LEADS: <span className="text-green">{newCount}</span></span>
          <span className="text-amber-dim">◆</span>
          <span className="text-amber text-[10px] px-6">PIPELINE: <span className="text-green">KES {pipeVal >= 1000000 ? (pipeVal/1000000).toFixed(1)+'M' : (pipeVal/1000).toFixed(0)+'K'}</span></span>
        </div>
      </div>

      <div className="h-8 bg-panel border-b border-border flex items-center px-2 gap-1 flex-shrink-0">
        {([
          { id: 'intel' as const, label: 'LEADS', key: 'F1' },
          { id: 'earnings' as const, label: 'EARNINGS', key: 'F2' },
          { id: 'pipeline' as const, label: 'PROPOSALS', key: 'F3' },
          { id: 'settings' as const, label: 'SYSTEM', key: 'F4' },
          { id: 'hiring' as const, label: 'HIRING', key: 'F6' },
        ]).map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`h-5 px-3 text-[9px] font-bold tracking-[0.15em] border rounded-sm transition-all flex items-center gap-1.5 ${activeTab === tab.id ? 'border-amber text-amber bg-[#2a1500] glow-amber' : 'border-border text-textDim hover:border-border-bright hover:text-amber'}`}>
            <span className="text-[8px] bg-[#333] px-1 rounded-[1px]">{tab.key}</span>
            {tab.label}
          </button>
        ))}
        <div className="flex-1" />
        <button onClick={fetchLeads} className="h-5 px-2 text-[9px] font-bold tracking-[0.1em] border border-border text-textDim hover:border-amber hover:text-amber rounded-sm flex items-center gap-1">
          <span className="text-[8px] bg-[#333] px-1 rounded-[1px]">F5</span> REFRESH
        </button>
        <a href="/pitch.html" target="_blank" className="h-5 px-2 text-[9px] font-bold tracking-[0.1em] border border-indigo-dim text-indigo hover:border-indigo hover:text-indigo rounded-sm flex items-center gap-1" style={{ borderColor: '#6366f1', color: '#818cf8' }}>
          <span className="text-[8px] bg-[#333] px-1 rounded-[1px]">◆</span> PITCH
        </a>
        <button onClick={handleSignOut} className="h-5 px-2 text-[9px] font-bold tracking-[0.1em] border border-border text-textDim hover:border-red hover:text-red rounded-sm flex items-center gap-1">
          <span className="text-[8px] bg-[#333] px-1 rounded-[1px]">F10</span> LOGOUT
        </button>
        <div className="text-green text-[10px] font-bold tracking-[0.15em] pl-3 border-l border-border ml-2">{clock}</div>
      </div>

      <div className="h-9 bg-panel border-b border-border flex items-center px-3 gap-2 flex-shrink-0">
        <span className="text-amber font-bold text-sm">❯</span>
        <input type="text" value={cmdInput} onChange={e => setCmdInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleCmd(cmdInput); if (e.key === 'Escape') setCmdInput(''); }}
          placeholder="Type command: LEADS, PROPOSALS, SYSTEM, REFRESH, HELP..."
          className="flex-1 bg-transparent border-none text-green text-[12px] outline-none placeholder:text-textDark font-mono caret-amber" />
        <span className="text-textDark text-[9px] tracking-[0.1em]">[ENTER] execute [ESC] clear</span>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-[340px] min-w-[280px] border-r border-border bg-panel flex flex-col overflow-hidden">
          <div className="h-7 border-b border-border flex items-center px-3 text-[9px] font-bold tracking-[0.2em] text-amber flex-shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-green mr-2 animate-pulse" />
            LIVE FEED — LEAD PIPELINE
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {leads.length === 0 ? (
              <div className="text-textDark text-[10px] text-center py-8 tracking-[0.1em]">NO ACTIVE POSITIONS</div>
            ) : leads.slice(0, 20).map(lead => {
              const isNew = lead.status === 'new';
              const isSigned = lead.status === 'signed' || lead.status === 'completed';
              const initials = lead.client_name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || '??';
              const time = new Date(lead.created_at).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
              return (
                <div key={lead.id} onClick={() => setSelectedLead(lead)}
                  className={`p-2.5 mb-1 border border-border hover:border-border-bright cursor-pointer transition-all ${isNew ? 'border-l-2 border-l-amber' : isSigned ? 'border-l-2 border-l-green' : ''}`}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-cyan text-[11px] font-bold">{initials}</span>
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 border rounded-sm ${isNew ? 'border-amber-dim text-amber bg-amber/10' : isSigned ? 'border-green-dim text-green bg-green/10' : 'border-border text-textDim'}`}>
                      {lead.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-[10px] text-textDim mb-1 truncate">{lead.client_name}</div>
                  <div className="flex justify-between text-[9px]">
                    <span className="text-textDark">{lead.budget_range || 'TBD'}</span>
                    <span className="text-textDark">{time}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden bg-base">
          <div className="flex-1 overflow-y-auto p-4">
            {activeTab === 'intel' && (leads.length > 0 || loading ? (
              <>
                <AnalyticsHub stats={{ total: stats.total, newLeads: stats.newLeads, velocity: stats.velocityPerc, pipelineValue: stats.pipelineValue, winRate: stats.winRate }} />
                <DataTable leads={leads} onSelectLead={setSelectedLead} onSort={() => {}} sortField={sortField} sortOrder={sortOrder} onFilter={setActiveFilter} activeFilter={activeFilter} onDeleteLead={handleDeleteLead} showDelete={true} />
              </>
            ) : <EmptyState />)}
            {activeTab === 'earnings' && <EarningsView />}
            {activeTab === 'pipeline' && <ProposalHub showToast={showToast} />}
            {activeTab === 'settings' && <SettingsView onUpdate={() => refreshAdminData()} />}
            {activeTab === 'hiring' && <HiringView showToast={showToast} />}
          </div>
        </div>
      </div>

      {selectedLead && <LeadDrawer lead={selectedLead} onClose={() => setSelectedLead(null)} onUpdate={fetchLeads} showToast={showToast} />}
      <ProposalModal lead={selectedLead} isOpen={isProposalOpen} onClose={() => setIsProposalOpen(false)} onSuccess={fetchLeads} />
      <ScheduleModal lead={selectedLead} isOpen={isScheduleOpen} onClose={() => setIsScheduleOpen(false)} onSuccess={fetchLeads} />

      {toast && (
        <div className={`fixed top-10 left-1/2 -translate-x-1/2 z-[300] px-5 py-2 border text-[10px] font-bold tracking-[0.15em] ${toast.type === 'success' ? 'border-green-dim text-green bg-[#001a00]' : 'border-red-dim text-red bg-[#1a0000]'}`}>
          {toast.text}
        </div>
      )}

      <style>{`
        @keyframes ticker { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
      `}</style>
    </div>
  );
}
