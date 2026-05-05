import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { isUserAdmin } from '../auth';
import { motion } from 'framer-motion';

export const AuthOverlay: React.FC = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'login' | 'otp'>('login');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'error' | 'success' | 'info' } | null>(null);

  const handleSendMagicLink = async () => {
    if (!email) return setMessage({ text: 'Please enter your admin email', type: 'error' });
    setLoading(true);
    setMessage(null);

    try {
      // Pre-check if email is in tedora_admins
      const { isAuthorized } = await isUserAdmin(email);
      if (!isAuthorized) {
        setMessage({ text: 'This email is not authorized for HQ access.', type: 'error' });
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.signInWithOtp({ email });
      if (error) throw error;

      setStep('otp');
      setMessage({ text: 'Transmission sent. Enter your 6-digit code.', type: 'info' });
    } catch (err: any) {
      setMessage({ text: err.message || 'Failed to send login code', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) return;
    setLoading(true);
    setMessage(null);

    try {
      const { error } = await supabase.auth.verifyOtp({ 
        email, 
        token: otp, 
        type: 'email' 
      });
      if (error) throw error;
      
      // onAuthStateChange in App.tsx will handle the rest
    } catch (err: any) {
      setMessage({ text: err.message || 'Incorrect or expired code.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center glass-panel">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm p-8 bg-panel border border-borderLight rounded-xl shadow-2xl"
      >
        <h2 className="font-display text-2xl font-bold mb-6 text-center tracking-tight text-white uppercase">
          ADMIN LOGIN
        </h2>

        {step === 'login' ? (
          <div className="space-y-4">
            <input 
              type="email" 
              placeholder="admin@tedoraltd.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-base border border-borderLight rounded-lg px-4 py-3 text-sm text-textMain focus:outline-none focus:border-indigo transition-colors"
            />
            <button 
              onClick={handleSendMagicLink}
              disabled={loading}
              className="w-full bg-indigo hover:bg-indigo/80 text-white font-medium py-3 rounded-lg transition-all text-sm shadow-[0_0_15px_rgba(99,102,241,0.3)] disabled:opacity-50"
            >
              {loading ? 'Sending link...' : 'Login'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-[10px] text-textMuted text-center uppercase tracking-widest font-bold">
              Enter Verification Code
            </p>
            <input 
              type="text" 
              placeholder="000000" 
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full bg-base border border-borderLight rounded-lg px-4 py-3 text-center tracking-[0.5em] text-lg text-textMain focus:outline-none focus:border-indigo transition-colors"
            />
            <button 
              onClick={handleVerifyOTP}
              disabled={loading}
              className="w-full bg-indigo hover:bg-indigo/80 text-white font-medium py-3 rounded-lg transition-all text-sm disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify Code'}
            </button>
            <button 
              onClick={() => setStep('login')}
              className="w-full bg-transparent border border-borderLight hover:bg-borderLight/30 text-textMuted font-medium py-2 rounded-lg transition-all text-sm"
            >
              Cancel
            </button>
          </div>
        )}

        {message && (
          <div className={`mt-4 text-center text-xs font-medium ${
            message.type === 'error' ? 'text-amber' : message.type === 'success' ? 'text-emerald' : 'text-indigo'
          }`}>
            {message.text}
          </div>
        )}
      </motion.div>
    </div>
  );
};
