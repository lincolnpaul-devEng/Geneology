import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { isUserAdmin } from '../auth';

export const AuthOverlay: React.FC = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'login' | 'otp'>('login');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSendMagicLink = async () => {
    if (!email) return setMessage('ERROR: EMAIL REQUIRED');
    setLoading(true);
    setMessage(null);
    try {
      const { isAuthorized } = await isUserAdmin(email);
      if (!isAuthorized) { setMessage('ACCESS DENIED: UNAUTHORIZED EMAIL'); setLoading(false); return; }
      const { error } = await supabase.auth.signInWithOtp({ 
        email,
        options: { shouldCreateUser: false }
      });
      if (error) throw error;
      setStep('otp');
      setMessage('CODE SENT. CHECK EMAIL.');
    } catch (err: any) {
      // Fallback: try magic link if OTP fails
      try {
        const { error: magicError } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: window.location.origin }
        });
        if (magicError) throw magicError;
        setMessage('MAGIC LINK SENT. CHECK EMAIL.');
        setStep('otp');
      } catch (fallbackErr: any) {
        setMessage(fallbackErr.message || 'FAILED TO SEND CODE');
      }
    } finally { setLoading(false); }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) return;
    setLoading(true);
    setMessage(null);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: otp, type: 'email' });
      if (error) throw error;
    } catch (err: any) {
      setMessage(err.message || 'INCORRECT OR EXPIRED CODE');
    } finally { setLoading(false); }
  };

  // Check if user clicked a magic link (has token in URL)
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        // User clicked magic link and is authenticated
        window.location.reload();
      }
    });
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-base">
      <div className="w-full max-w-sm border border-border bg-panel p-6">
        <div className="text-center mb-6">
          <div className="text-amber text-[10px] tracking-[0.3em] mb-1">⚡ TEDORA TERMINAL</div>
          <h2 className="text-amber text-[14px] font-bold tracking-[0.2em]">AUTHENTICATION REQUIRED</h2>
          <div className="text-textDark text-[8px] tracking-[0.2em] mt-1">BLOOMBERG-STYLE COMMAND CENTER v2.0</div>
        </div>

        {step === 'login' ? (
          <div className="space-y-3">
            <input
              type="email"
              placeholder="admin@tedoraltd.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSendMagicLink(); }}
              className="w-full bg-[#111] border border-border text-green px-3 py-2 text-[12px] outline-none focus:border-amber font-mono text-center"
            />
            <button onClick={handleSendMagicLink} disabled={loading} className="w-full bg-amber text-black font-bold py-2 text-[11px] tracking-[0.15em] hover:bg-amber-dim disabled:opacity-50">
              {loading ? 'AUTHENTICATING...' : 'AUTHENTICATE'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-[10px] text-textDim text-center tracking-[0.1em]">ENTER 6-DIGIT VERIFICATION CODE</div>
            <input
              type="text"
              placeholder="000000"
              maxLength={6}
              value={otp}
              onChange={e => setOtp(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleVerifyOTP(); }}
              className="w-full bg-[#111] border border-border text-green px-3 py-2 text-center tracking-[0.5em] text-[16px] outline-none focus:border-amber font-mono"
            />
            <button onClick={handleVerifyOTP} disabled={loading} className="w-full bg-amber text-black font-bold py-2 text-[11px] tracking-[0.15em] hover:bg-amber-dim disabled:opacity-50">
              {loading ? 'VERIFYING...' : 'VERIFY CODE'}
            </button>
            <button onClick={() => { setStep('login'); setOtp(''); setMessage(null); }} className="w-full border border-border text-textDim py-2 text-[10px] tracking-[0.15em] hover:border-border-bright hover:text-text">
              BACK
            </button>
          </div>
        )}

        {message && (
          <div className={`mt-3 text-center text-[10px] font-bold tracking-[0.1em] ${
            message.includes('DENIED') || message.includes('FAILED') || message.includes('INCORRECT') ? 'text-red' : 'text-green'
          }`}>
            {message}
          </div>
        )}
      </div>
    </div>
  );
};
