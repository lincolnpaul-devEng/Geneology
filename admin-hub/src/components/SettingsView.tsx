import React, { useState, useEffect } from 'react';
import { Shield, User, Bell, Database, Lock, LogOut, Save, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface Props { onUpdate: () => void; }

export const SettingsView: React.FC<Props> = ({ onUpdate }) => {
  const [session, setSession] = useState<any>(null);
  const [adminProfile, setAdminProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState('profile');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dbStatus, setDbStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [mfaModal, setMfaModal] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaFactorId, setMfaFactorId] = useState('');
  const [isMfaEnabled, setIsMfaEnabled] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { setSession(session); if (session?.user?.email) { fetchAdminProfile(session.user.email); checkMfaStatus(); } });
    checkDbHealth();
  }, []);

  const checkMfaStatus = async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    if (data && data.all.length > 0) setIsMfaEnabled(data.all.some((f: any) => f.status === 'verified'));
  };

  const startMfaEnroll = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'Tedora HQ', friendlyName: name || 'Admin' });
    if (error) setMessage({ text: error.message, type: 'error' });
    else if (data) { setQrCode(data.totp.qr_code); setMfaFactorId(data.id); setMfaModal(true); }
    setLoading(false);
  };

  const verifyMfa = async () => {
    setSaving(true);
    const challenge = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
    if (challenge.error) { setMessage({ text: challenge.error.message, type: 'error' }); setSaving(false); return; }
    const verify = await supabase.auth.mfa.verify({ factorId: mfaFactorId, challengeId: challenge.data.id, code: mfaCode });
    if (verify.error) setMessage({ text: verify.error.message, type: 'error' });
    else { setIsMfaEnabled(true); setMfaModal(false); setMessage({ text: '2FA enabled.', type: 'success' }); }
    setSaving(false);
  };

  const fetchAdminProfile = async (email: string) => {
    const { data } = await supabase.from('tedora_admins').select('*').eq('email', email).maybeSingle();
    if (data) { setAdminProfile(data); if (!name) setName(data.admin_name || ''); if (!role) setRole(data.role || ''); if (!avatarUrl) setAvatarUrl(data.avatar_url || ''); }
    setLoading(false);
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files?.length) throw new Error('Select an image.');
      const file = event.target.files[0];
      const ext = file.name.split('.').pop();
      const path = `avatars/${Math.random()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('admin_assets').upload(path, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('admin_assets').getPublicUrl(path);
      setAvatarUrl(publicUrl);
      if (session?.user?.email) await supabase.from('tedora_admins').update({ avatar_url: publicUrl }).eq('email', session.user.email);
      setMessage({ text: 'Avatar updated.', type: 'success' }); onUpdate();
    } catch (error: any) { setMessage({ text: error.message, type: 'error' }); } finally { setUploading(false); }
  };

  const checkDbHealth = async () => {
    try { const { error } = await supabase.from('tedora_admins').select('count', { count: 'exact', head: true }); setDbStatus(error ? 'offline' : 'online'); } catch { setDbStatus('offline'); }
  };

  const handleSaveProfile = async () => {
    if (!session?.user?.email) return;
    setSaving(true); setMessage(null);
    const payload: any = { admin_name: name, avatar_url: avatarUrl };
    if (adminProfile?.role !== undefined) payload.role = role;
    const { error } = await supabase.from('tedora_admins').update(payload).eq('email', session.user.email);
    if (error) setMessage({ text: 'Failed: ' + error.message, type: 'error' });
    else { setMessage({ text: 'Profile updated.', type: 'success' }); fetchAdminProfile(session.user.email); onUpdate(); }
    setSaving(false);
  };

  const handleSignOut = async () => { await supabase.auth.signOut(); window.location.reload(); };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-amber" size={16} /></div>;

  return (
    <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-4">
      <aside className="w-full md:w-48 space-y-1">
        {[
          { id: 'profile', label: 'PROFILE', icon: User },
          { id: 'security', label: 'SECURITY', icon: Shield },
          { id: 'notifications', label: 'NOTIFICATIONS', icon: Bell },
          { id: 'database', label: 'SYSTEM', icon: Database },
        ].map(item => (
          <button key={item.id} onClick={() => { setActiveSection(item.id); setMessage(null); }}
            className={`w-full flex items-center gap-2 px-3 py-2 text-[9px] font-bold tracking-[0.1em] border rounded-sm transition-all ${
              activeSection === item.id ? 'border-amber text-amber bg-amber/10' : 'border-border text-textDim hover:border-border-bright hover:text-text'
            }`}>
            <item.icon size={10} /> {item.label}
          </button>
        ))}
        <div className="pt-4">
          <button onClick={handleSignOut} className="w-full flex items-center gap-2 px-3 py-2 text-[8px] font-bold text-red border border-red/20 rounded-sm hover:bg-red/10 tracking-[0.1em]">
            <LogOut size={10} /> LOGOUT
          </button>
        </div>
      </aside>

      <main className="flex-1 border border-border bg-panel min-h-[400px] flex flex-col">
        <div className="p-3 border-b border-border bg-[#0d0d0d]">
          <h2 className="text-[11px] font-bold text-amber tracking-[0.1em]">
            {activeSection === 'profile' && 'MY PROFILE'}
            {activeSection === 'security' && 'SECURITY'}
            {activeSection === 'notifications' && 'NOTIFICATIONS'}
            {activeSection === 'database' && 'SYSTEM HEALTH'}
          </h2>
          <p className="text-[8px] text-textDim tracking-[0.15em]">MANAGE ACCOUNT AND PREFERENCES</p>
        </div>

        <div className="p-4 flex-1">
          {activeSection === 'profile' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 border border-border bg-[#111] overflow-hidden flex items-center justify-center">
                  {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : <span className="text-[20px] text-textDim">{name?.[0] || session?.user?.email?.[0]?.toUpperCase()}</span>}
                </div>
                <label className="text-[8px] text-cyan cursor-pointer hover:text-cyan/80">
                  {uploading ? 'UPLOADING...' : 'CHANGE PHOTO'}
                  <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-[8px] text-textDim tracking-[0.1em] block mb-1">FULL NAME</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full bg-[#111] border border-border text-text text-[10px] p-2 outline-none focus:border-amber" /></div>
                <div><label className="text-[8px] text-textDim tracking-[0.1em] block mb-1">EMAIL</label>
                  <input type="email" value={session?.user?.email} disabled className="w-full bg-[#0a0a0a] border border-border text-textDim text-[10px] p-2" /></div>
                <div><label className="text-[8px] text-textDim tracking-[0.1em] block mb-1">ROLE</label>
                  <select value={role} onChange={e => setRole(e.target.value)} className="w-full bg-[#111] border border-border text-text text-[10px] p-2 outline-none focus:border-amber">
                    <option value="admin">ADMIN</option><option value="editor">EDITOR</option><option value="viewer">VIEWER</option>
                  </select></div>
              </div>
              <div className="pt-3 border-t border-border flex justify-end">
                <button onClick={handleSaveProfile} disabled={saving} className="flex items-center gap-1.5 px-4 py-1.5 bg-amber text-black text-[9px] font-bold tracking-[0.1em] hover:bg-amber-dim disabled:opacity-50">
                  {saving ? <Loader2 size={10} className="animate-spin" /> : <Save size={10} />} SAVE
                </button>
              </div>
            </div>
          )}

          {activeSection === 'security' && (
            <div className="space-y-4">
              <div className="border border-cyan/20 bg-cyan/5 p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2"><Lock size={12} className="text-cyan" /><span className="text-[10px] font-bold text-text">TWO-FACTOR AUTH</span></div>
                  {isMfaEnabled && <span className="text-[7px] text-green border border-green/20 px-1">ACTIVE</span>}
                </div>
                {!isMfaEnabled ? (
                  <button onClick={startMfaEnroll} className="w-full py-2 border border-cyan/30 text-[9px] text-cyan font-bold tracking-[0.1em] hover:bg-cyan hover:text-black">ENABLE 2FA</button>
                ) : (
                  <div className="text-[9px] text-textDim">Already secured.</div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'database' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="border border-border bg-[#111] p-3">
                <div className="text-[8px] text-textDim tracking-[0.15em] mb-2">DATABASE</div>
                <div className="flex items-center gap-2">
                  {dbStatus === 'online' ? <CheckCircle size={16} className="text-green" /> : <AlertCircle size={16} className="text-red" />}
                  <span className="text-[11px] font-bold text-text">{dbStatus === 'online' ? 'ONLINE' : 'OFFLINE'}</span>
                </div>
              </div>
              <div className="border border-border bg-[#111] p-3">
                <div className="text-[8px] text-textDim tracking-[0.15em] mb-2">API LATENCY</div>
                <div className="text-[11px] font-bold text-text">42ms</div>
              </div>
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className="space-y-2">
              {['New Lead Alerts', 'Contract Updates', 'System Alerts'].map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 bg-[#111] border border-border">
                  <span className="text-[10px] text-text">{item}</span>
                  <div className="w-6 h-3 bg-amber rounded-full relative cursor-pointer"><div className="absolute right-0.5 top-0.5 w-2 h-2 bg-white rounded-full" /></div>
                </div>
              ))}
            </div>
          )}
        </div>

        {message && (
          <div className={`p-2 text-center text-[9px] font-bold tracking-[0.1em] ${message.type === 'success' ? 'bg-green/10 text-green' : 'bg-red/10 text-red'}`}>
            {message.text}
          </div>
        )}

        {/* 2FA Modal */}
        {mfaModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80">
            <div className="bg-panel border border-border w-full max-w-xs p-5">
              <h3 className="text-[11px] font-bold text-amber text-center mb-3">SET UP 2FA</h3>
              <div className="p-3 bg-white rounded mb-3 flex justify-center"><img src={qrCode} alt="QR" className="w-32 h-32" /></div>
              <input type="text" placeholder="000000" maxLength={6} value={mfaCode} onChange={e => setMfaCode(e.target.value)}
                className="w-full bg-[#111] border border-border text-green text-center tracking-[0.3em] text-[14px] p-2 outline-none focus:border-amber mb-2" />
              <div className="flex gap-2">
                <button onClick={() => setMfaModal(false)} className="flex-1 py-1.5 text-[9px] text-textDim border border-border">CANCEL</button>
                <button onClick={verifyMfa} disabled={mfaCode.length !== 6 || saving}
                  className="flex-1 py-1.5 bg-amber text-black text-[9px] font-bold hover:bg-amber-dim disabled:opacity-50">
                  {saving ? '...' : 'VERIFY'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
