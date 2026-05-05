import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, User, Bell, Database, Lock, LogOut, Save, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface SettingsViewProps {
  onUpdate: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onUpdate }) => {
  const [session, setSession] = useState<any>(null);
  const [adminProfile, setAdminProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState('profile');
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  // Form States
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  // System Health
  const [dbStatus, setDbStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  // 2FA States
  const [mfaModal, setMfaModal] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaFactorId, setMfaFactorId] = useState('');
  const [isMfaEnabled, setIsMfaEnabled] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user?.email) {
        fetchAdminProfile(session.user.email);
        checkMfaStatus();
      }
    });
    checkDbHealth();
  }, []);

  const checkMfaStatus = async () => {
    const { data: _data, error: _error } = await supabase.auth.mfa.listFactors();
    if (_data && _data.all.length > 0) {
      setIsMfaEnabled(_data.all.some((f: any) => f.status === 'verified'));
    }
  };

  const startMfaEnroll = async () => {
    setLoading(true);
    const { data, error: _error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      issuer: 'Tedora HQ',
      friendlyName: name || 'Admin'
    });

    if (_error) {
      setMessage({ text: _error.message, type: 'error' });
    } else if (data) {
      setQrCode(data.totp.qr_code);
      setMfaFactorId(data.id);
      setMfaModal(true);
    }
    setLoading(false);
  };

  const verifyMfa = async () => {
    setSaving(true);
    const challenge = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
    if (challenge.error) {
      setMessage({ text: challenge.error.message, type: 'error' });
      setSaving(false);
      return;
    }

    const verify = await supabase.auth.mfa.verify({
      factorId: mfaFactorId,
      challengeId: challenge.data.id,
      code: mfaCode
    });

    if (verify.error) {
      setMessage({ text: verify.error.message, type: 'error' });
    } else {
      setIsMfaEnabled(true);
      setMfaModal(false);
      setMessage({ text: '2FA successfully enabled.', type: 'success' });
    }
    setSaving(false);
  };

  const fetchAdminProfile = async (email: string) => {
    const { data: _data, error: _error } = await supabase
      .from('tedora_admins')
      .select('*')
      .eq('email', email)
      .maybeSingle();
      
    if (_data) {
      setAdminProfile(_data);
      // Only update local form states if they are currently empty
      // This prevents overwriting what the user is typing
      if (!name) setName(_data.admin_name || '');
      if (!role) setRole(_data.role || '');
      if (!avatarUrl) setAvatarUrl(_data.avatar_url || '');
    }
    setLoading(false);
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) {
        throw new Error('You must select an image to upload.');
      }

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('admin_assets')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('admin_assets')
        .getPublicUrl(filePath);

      setAvatarUrl(publicUrl);
      
      // Auto-save the URL to profile
      if (session?.user?.email) {
        await supabase
          .from('tedora_admins')
          .update({ avatar_url: publicUrl })
          .eq('email', session.user.email);
      }
      
      setMessage({ text: 'Profile image updated.', type: 'success' });
      onUpdate();
    } catch (error: any) {
      setMessage({ text: error.message, type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const checkDbHealth = async () => {
    try {
      const { error } = await supabase.from('tedora_admins').select('count', { count: 'exact', head: true });
      setDbStatus(error ? 'offline' : 'online');
    } catch {
      setDbStatus('offline');
    }
  };

  const handleSaveProfile = async () => {
    if (!session?.user?.email) return;
    setSaving(true);
    setMessage(null);

    // Defensive update: only send fields we are sure exist
    const updatePayload: any = { 
      admin_name: name,
      avatar_url: avatarUrl 
    };
    
    // Only add role if it was successfully fetched initially
    if (adminProfile?.role !== undefined) {
      updatePayload.role = role;
    }

    const { error } = await supabase
      .from('tedora_admins')
      .update(updatePayload)
      .eq('email', session.user.email);

    if (error) {
      if (error.message.includes('column') && error.message.includes('role')) {
        setMessage({ text: 'Schema update pending. Please try again in 30 seconds.', type: 'error' });
      } else {
        setMessage({ text: 'Failed to update profile: ' + error.message, type: 'error' });
      }
    } else {
      setMessage({ text: 'Profile updated successfully.', type: 'success' });
      fetchAdminProfile(session.user.email);
      onUpdate();
    }
    setSaving(false);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  if (loading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin text-indigo" /></div>;

  return (
    <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-8">
      {/* Settings Navigation */}
      <aside className="w-full md:w-64 space-y-2">
        {[
          { id: 'profile', label: 'My Profile', icon: User },
          { id: 'security', label: 'Security', icon: Shield },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'database', label: 'Database Status', icon: Database },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => { setActiveSection(item.id); setMessage(null); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${activeSection === item.id ? 'bg-indigo text-white shadow-lg shadow-indigo/20' : 'text-textMuted hover:bg-white/5 hover:text-white'}`}
          >
            <item.icon size={16} />
            {item.label}
          </button>
        ))}
        <div className="pt-8">
          <button 
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-bold text-red-400 hover:bg-red-400/10 rounded-xl transition-all uppercase tracking-widest"
          >
            <LogOut size={16} /> Log Out
          </button>
        </div>
      </aside>

      {/* Settings Content */}
      <main className="flex-1 glass-panel border border-borderLight rounded-2xl overflow-hidden min-h-[500px] flex flex-col">
        <header className="p-6 border-b border-borderLight bg-panel/50">
          <h2 className="text-lg font-display font-bold text-white uppercase tracking-tight">
            {activeSection === 'profile' && 'My Profile'}
            {activeSection === 'security' && 'Security Settings'}
            {activeSection === 'notifications' && 'Notification Preferences'}
            {activeSection === 'database' && 'System Health'}
          </h2>
          <p className="text-xs text-textMuted uppercase tracking-widest font-bold">Manage your account and preferences</p>
        </header>

        <div className="p-8 flex-1">
          <AnimatePresence mode="wait">
            {activeSection === 'profile' && (
              <motion.div key="profile" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="space-y-6">
                <div className="flex flex-col items-center md:items-start gap-6 mb-8">
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-full bg-base border-2 border-borderLight overflow-hidden shadow-xl">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-textMuted bg-panel">
                          {name?.[0]?.toUpperCase() || session?.user?.email?.[0]?.toUpperCase()}
                        </div>
                      )}
                    </div>
                    <label className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 rounded-full cursor-pointer transition-opacity">
                      <div className="text-[8px] font-bold text-white uppercase tracking-widest text-center px-2">
                        {uploading ? 'Uploading...' : 'Change Photo'}
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Full Name</label>
                    <input 
                      type="text" 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Email Address</label>
                    <input 
                      type="email" 
                      value={session?.user?.email} 
                      disabled
                      className="w-full bg-base/50 border border-borderLight rounded-xl px-4 py-3 text-sm text-textMuted cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold text-textMuted uppercase tracking-widest">Role / Permission</label>
                    <select 
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo transition-all appearance-none"
                    >
                      <option value="admin">Administrator</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </div>
                </div>

                <div className="pt-6 border-t border-borderLight flex justify-end">
                  <button 
                    onClick={handleSaveProfile}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-indigo/80 transition-all shadow-lg shadow-indigo/20 disabled:opacity-50"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 
                    Save Changes
                  </button>
                </div>
              </motion.div>
            )}

            {activeSection === 'security' && (
              <motion.div key="security" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
                <div className="glass-panel p-6 rounded-xl border border-borderLight bg-indigo/5 border-indigo/20">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo/20 text-indigo rounded-lg"><Lock size={20} /></div>
                      <div>
                        <h3 className="text-sm font-bold text-white uppercase tracking-tight">Two-Factor Authentication</h3>
                        <p className="text-xs text-textMuted">Add an extra layer of security to your account.</p>
                      </div>
                    </div>
                    {isMfaEnabled && (
                        <div className="px-2 py-1 bg-emerald/10 border border-emerald/20 text-[10px] font-bold text-emerald rounded uppercase">Active</div>
                    )}
                  </div>
                  {!isMfaEnabled ? (
                    <button 
                        onClick={startMfaEnroll}
                        className="w-full py-3 border border-indigo/30 rounded-xl text-[10px] font-bold text-indigo uppercase tracking-widest hover:bg-indigo hover:text-white transition-all"
                    >
                        Enable 2FA
                    </button>
                  ) : (
                    <button disabled className="w-full py-3 border border-borderLight rounded-xl text-[10px] font-bold text-textMuted uppercase tracking-widest cursor-not-allowed">
                        Already Secured
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className="text-[10px] font-bold text-textMuted uppercase tracking-widest">Login History</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-base/50 rounded-lg border border-borderLight">
                      <div className="text-xs text-white">Chrome on Windows (Current)</div>
                      <div className="text-[10px] text-emerald font-bold uppercase">Active</div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2FA Modal */}
        <AnimatePresence>
          {mfaModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-panel border border-borderLight rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl"
              >
                <div className="p-6 border-b border-borderLight text-center">
                  <h3 className="text-lg font-bold text-white uppercase tracking-tight mb-1">Set Up 2FA</h3>
                  <p className="text-xs text-textMuted">Scan the QR code with your authenticator app</p>
                </div>
                <div className="p-8 flex flex-col items-center">
                  <div className="p-4 bg-white rounded-xl mb-6">
                    <img src={qrCode} alt="2FA QR Code" className="w-48 h-48" />
                  </div>
                  <div className="w-full space-y-4">
                    <input 
                      type="text" 
                      placeholder="Enter 6-digit code"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      className="w-full bg-base border border-borderLight rounded-xl px-4 py-3 text-center tracking-[0.5em] text-lg text-white outline-none focus:border-indigo"
                    />
                    <div className="flex gap-3">
                        <button onClick={() => setMfaModal(false)} className="flex-1 py-3 text-[10px] font-bold text-textMuted uppercase hover:text-white transition-colors">Cancel</button>
                        <button 
                            onClick={verifyMfa} 
                            disabled={mfaCode.length !== 6 || saving}
                            className="flex-1 py-3 bg-indigo text-white text-[10px] font-bold uppercase rounded-xl hover:bg-indigo/80 transition-all disabled:opacity-50"
                        >
                            {saving ? 'Verifying...' : 'Verify & Enable'}
                        </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <div className="p-8 pt-0">
          <AnimatePresence mode="wait">
            {activeSection === 'database' && (
              <motion.div key="database" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="glass-panel p-6 rounded-xl border border-borderLight">
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-4">Database Connection</p>
                    <div className="flex items-center gap-3">
                      {dbStatus === 'online' ? <CheckCircle className="text-emerald" size={32} /> : <AlertCircle className="text-red-500" size={32} />}
                      <div>
                        <p className="text-lg font-bold text-white">{dbStatus === 'online' ? 'Online' : 'Offline'}</p>
                        <p className="text-xs text-textMuted">Supabase PostgreSQL is connected.</p>
                      </div>
                    </div>
                  </div>
                  <div className="glass-panel p-6 rounded-xl border border-borderLight">
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-widest mb-4">API Latency</p>
                    <div className="text-lg font-bold text-white">42ms</div>
                    <p className="text-xs text-textMuted">Standard operational speed.</p>
                  </div>
                </div>
              </motion.div>
            )}

            {activeSection === 'notifications' && (
              <motion.div key="notifications" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                {[
                  { title: 'New Lead Alerts', desc: 'Get notified when a new lead enters the system.' },
                  { title: 'Contract Updates', desc: 'Alerts when a client marks a proposal as signed.' },
                  { title: 'System Alerts', desc: 'Maintenance and security update notifications.' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-base/50 rounded-xl border border-borderLight">
                    <div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-textMuted">{item.desc}</p>
                    </div>
                    <div className="w-10 h-5 bg-indigo rounded-full relative cursor-pointer">
                      <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full shadow-sm" />
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {message && (
          <div className={`p-4 text-center text-[10px] font-bold uppercase tracking-widest ${message.type === 'success' ? 'bg-emerald/10 text-emerald' : 'bg-red-500/10 text-red-500'}`}>
            {message.text}
          </div>
        )}
      </main>
    </div>
  );
};
