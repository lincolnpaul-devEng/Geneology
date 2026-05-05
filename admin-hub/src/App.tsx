import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { isUserAdmin } from './auth';
import { AuthOverlay } from './components/AuthOverlay';
import { DataTable } from './components/DataTable';
import { LeadDrawer } from './components/LeadDrawer';
import { AnalyticsHub } from './components/AnalyticsHub';
import { EmptyState } from './components/EmptyState';
import { SettingsView } from './components/SettingsView';
import { ProposalModal } from './components/ProposalModal';
import { ScheduleModal } from './components/ScheduleModal';
import { ProposalHub } from './components/ProposalHub';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Target, Settings as SettingsIcon, LogOut } from 'lucide-react';

export default function App() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'intel' | 'pipeline' | 'settings'>('intel');
  const [session, setSession] = useState<any>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [adminData, setAdminData] = useState<any>(null);
  const [toast, setToast] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
  };

  // Filter/Sort State (Server-Side Logic)
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortField, setSortField] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modal/Drawer States
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [isProposalOpen, setIsProposalOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);

  // Velocity Stats
  const [velocity, setVelocity] = useState({ this_week: 0, last_week: 0 });

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      handleAuthStateChange(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      handleAuthStateChange(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      fetchLeads();
      fetchVelocity();
    }
  }, [isAuthorized, activeFilter, sortField, sortOrder]);

  const refreshAdminData = async (userEmail?: string) => {
    const email = userEmail || session?.user?.email;
    if (!email) return;

    try {
      const { data, error } = await supabase
        .from('tedora_admins')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setAdminData(data);
      } else {
        // If they are authorized but have no record, create one
        const { data: newData, error: insertError } = await supabase
          .from('tedora_admins')
          .insert([{ email, role: 'admin', admin_name: email.split('@')[0] }])
          .select()
          .single();
        
        if (newData) setAdminData(newData);
        if (insertError) console.error("Could not create admin record:", insertError);
      }
    } catch (err) {
      console.error("Failed to fetch admin data:", err);
    }
  };

  const handleAuthStateChange = async (session: any) => {
    setSession(session);
    if (session) {
      setAuthChecking(true);
      const { isAuthorized: authorized } = await isUserAdmin(session.user.email);
      setIsAuthorized(authorized);
      if (authorized) {
        await refreshAdminData(session.user.email);
      }
      setAuthChecking(false);
    } else {
      setIsAuthorized(false);
      setAdminData(null);
      setAuthChecking(false);
    }
  };

  const fetchLeads = async () => {
    setLoading(true);
    let query = supabase
      .from('tedora_leads')
      .select(`
        *,
        lead_intelligence(ai_score, priority_label, top_contributing_factors)
      `);

    // Server-Side Filtering
    if (activeFilter !== 'all') {
      query = query.eq('status', activeFilter);
    }

    // Server-Side Sorting
    if (sortField === 'ai_score') {
      // Sorting by joined table requires special handling or a view, 
      // but for leads we can sort by id if necessary or use order in join.
      // For simplicity in this demo, we order by status if not score.
      query = query.order('created_at', { ascending: sortOrder === 'asc' });
    } else {
      query = query.order(sortField, { ascending: sortOrder === 'asc' });
    }

    const { data, error } = await query;
    if (!error && data) {
      setLeads(data);
    }
    setLoading(false);
  };

  const fetchVelocity = async () => {
    const { data } = await supabase.from('pipeline_velocity').select('*').single();
    if (data) setVelocity(data);
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const calculateStats = () => {
    let stats = { total: leads.length, newLeads: 0, pipelineValue: 0, winRate: 0, velocityPerc: 0 };
    let won = 0;
    
    leads.forEach(l => {
      if (l.status === 'new') stats.newLeads++;
      if (l.status === 'signed' || l.status === 'completed') won++;

      if (l.status !== 'completed' && l.status !== 'signed') {
        const budgetStr = (l.budget_range || '').toLowerCase();
        const nums = budgetStr.match(/\d+/g);
        if (nums && nums.length > 0) {
            let rawNum = parseInt(nums[nums.length - 1]);
            let multiplier = 1;
            if (budgetStr.includes('m')) multiplier = 1000000;
            else if (budgetStr.includes('k')) multiplier = 1000;
            stats.pipelineValue += (rawNum * multiplier);
        }
      }
    });

    stats.winRate = leads.length > 0 ? Math.round((won / leads.length) * 100) : 0;
    
    // Velocity calculation: ((this - last) / last) * 100
    if (velocity.last_week > 0) {
        stats.velocityPerc = Math.round(((velocity.this_week - velocity.last_week) / velocity.last_week) * 100);
    } else if (velocity.this_week > 0) {
        stats.velocityPerc = 100;
    }

    return stats;
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  if (authChecking) {
    return (
      <div className="h-screen w-full bg-base flex items-center justify-center">
        <div className="text-[10px] text-textMuted uppercase tracking-widest animate-pulse">Connecting to dashboard...</div>
      </div>
    );
  }

  if (!session || !isAuthorized) {
    return <AuthOverlay />;
  }

  const stats = calculateStats();

  return (
    <div className="flex h-screen w-full bg-[#0B0E14] text-[#F0F6FC] font-sans overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-64 bg-panel border-r border-borderLight flex flex-col z-20">
        <div className="p-8">
          <div className="font-display text-xl font-bold text-white mb-10 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo flex items-center justify-center shadow-lg shadow-indigo/20">
              <Target size={18} className="text-white" />
            </div>
            ADMIN PANEL
          </div>

          <nav className="space-y-1">
            {[
              { id: 'intel', label: 'Leads', icon: LayoutDashboard },
              { id: 'pipeline', label: 'Pipeline', icon: Target },
              { id: 'settings', label: 'Settings', icon: SettingsIcon },
            ].map((tab) => (
              <button 
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-bold uppercase tracking-wider rounded-xl transition-all ${activeTab === tab.id ? 'bg-indigo text-white shadow-lg shadow-indigo/20' : 'text-textMuted hover:bg-white/5 hover:text-white'}`}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-8 border-t border-borderLight">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo to-emerald overflow-hidden flex items-center justify-center text-[10px] font-bold">
              {adminData?.avatar_url ? (
                <img src={adminData.avatar_url} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                adminData?.admin_name?.[0] || session.user.email[0].toUpperCase()
              )}
            </div>
            <div className="overflow-hidden">
              <p className="text-[10px] text-white font-bold truncate">{adminData?.admin_name || session.user.email}</p>
              <p className="text-[8px] text-textMuted uppercase font-bold tracking-widest">{adminData?.role || 'Authorized Admin'}</p>
            </div>
          </div>
          <button 
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-2 text-[10px] font-bold text-textMuted hover:text-amber transition-colors uppercase tracking-widest"
          >
            <LogOut size={14} /> Log Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#161B22] via-[#0B0E14] to-[#0B0E14]">
        <header className="h-[72px] border-b border-borderLight px-8 flex items-center justify-between z-10 bg-panel/30 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-bold uppercase tracking-[0.1em] text-white">
              {activeTab === 'intel' ? 'Lead Dashboard' : activeTab === 'pipeline' ? 'Active Pipeline' : 'Settings'}
            </h1>
            {loading && <div className="w-1 h-1 rounded-full bg-indigo animate-ping" />}
          </div>

          <div className="flex items-center gap-4 border-l border-borderLight pl-6 relative">
            <div className="text-right hidden md:block">
              <p className="text-[10px] font-bold text-white leading-tight">{adminData?.admin_name || session?.user?.email}</p>
              <p className="text-[8px] text-textMuted uppercase font-bold tracking-widest leading-tight">{adminData?.role || 'Admin'}</p>
            </div>
            <button 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo to-emerald p-[1px] hover:shadow-[0_0_15px_rgba(99,102,241,0.4)] transition-all cursor-pointer"
            >
              <div className="w-full h-full rounded-full bg-panel overflow-hidden flex items-center justify-center text-[10px] font-bold">
                {adminData?.avatar_url ? (
                  <img src={adminData.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  adminData?.admin_name?.[0] || session?.user?.email?.[0].toUpperCase()
                )}
              </div>
            </button>

            {/* Profile Dropdown */}
            <AnimatePresence>
              {isDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)} />
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 top-[60px] w-64 bg-panel border border-borderLight rounded-2xl shadow-2xl z-50 overflow-hidden"
                  >
                    <div className="p-5 bg-base/30 border-b border-borderLight">
                      <p className="text-sm font-bold text-white truncate">{adminData?.admin_name || 'Administrator'}</p>
                      <p className="text-[10px] text-textMuted truncate mb-3">{session?.user?.email}</p>
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-indigo/10 border border-indigo/20 text-[8px] font-bold text-indigo uppercase tracking-widest">
                        Role: {adminData?.role || 'System Admin'}
                      </div>
                    </div>
                    <div className="p-2">
                      <button 
                        onClick={() => { setActiveTab('settings'); setIsDropdownOpen(false); }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold text-textMuted hover:text-white hover:bg-white/5 rounded-xl transition-all uppercase tracking-widest"
                      >
                        <SettingsIcon size={14} /> Profile Settings
                      </button>
                      <button 
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold text-red-400 hover:bg-red-400/10 rounded-xl transition-all uppercase tracking-widest"
                      >
                        <LogOut size={14} /> Log Out
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <AnimatePresence mode="wait">
            {activeTab === 'intel' && (
              <motion.section 
                key="intel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="w-full max-w-[1400px] mx-auto"
              >
                {leads.length > 0 || loading ? (
                  <>
                    <AnalyticsHub stats={{
                        total: stats.total,
                        newLeads: stats.newLeads,
                        velocity: stats.velocityPerc,
                        pipelineValue: stats.pipelineValue,
                        winRate: stats.winRate
                    }} />
                    <DataTable 
                      leads={leads} 
                      onSelectLead={setSelectedLead}
                      onSort={handleSort}
                      sortField={sortField}
                      sortOrder={sortOrder}
                      onFilter={setActiveFilter}
                      activeFilter={activeFilter}
                    />
                  </>
                ) : (
                  <EmptyState />
                )}
              </motion.section>
            )}

            {activeTab === 'pipeline' && (
              <motion.section 
                key="pipeline" 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="w-full max-w-[1400px] mx-auto"
              >
                <ProposalHub showToast={showToast} />
              </motion.section>
            )}

            {activeTab === 'settings' && (
              <motion.section key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <SettingsView onUpdate={refreshAdminData} />
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {selectedLead && (
          <LeadDrawer 
            lead={selectedLead} 
            onClose={() => setSelectedLead(null)} 
            onUpdate={fetchLeads} 
            showToast={showToast}
          />
        )}
      </AnimatePresence>

      <ProposalModal 
        lead={selectedLead} 
        isOpen={isProposalOpen} 
        onClose={() => setIsProposalOpen(false)} 
        onSuccess={fetchLeads} 
      />
      <ScheduleModal 
        lead={selectedLead} 
        isOpen={isScheduleOpen} 
        onClose={() => setIsScheduleOpen(false)} 
        onSuccess={fetchLeads} 
      />
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-8 left-1/2 -translate-x-1/2 z-[300] px-6 py-3 rounded-xl border shadow-2xl flex items-center gap-3 font-bold text-[10px] uppercase tracking-widest bg-panel ${toast.type === 'success' ? 'border-emerald/20 text-emerald' : 'border-red-500/20 text-red-500'}`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
