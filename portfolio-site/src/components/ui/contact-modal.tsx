import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MailIcon, PhoneIcon, MapPinIcon, CheckCircle2, AlertCircle, Loader2, X, PlusIcon } from 'lucide-react';
import { submitTedoraLead, type TedoraLeadPayload } from '@/lib/supabase';

// Global intake state gatekeeper
let intakeIsClosedState = false;

export const setIntakeClosed = (closed: boolean) => {
  intakeIsClosedState = closed;
};

export const isIntakeClosed = () => intakeIsClosedState;

// Global event bus so any button on the page can open the modal cleanly
export const openContactModal = () => {
  if (intakeIsClosedState) return;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open-contact-modal'));
  }
};

export const closeContactModal = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('close-contact-modal'));
  }
};

interface ContactModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function ContactModal({ isOpen: controlledIsOpen, onClose: controlledOnClose }: ContactModalProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const [formData, setFormData] = useState<TedoraLeadPayload>({
    client_name: '',
    client_email: '',
    phone_number: '',
    company_name: '',
    budget_range: '10k-25k',
    problem_statement: '',
  });

  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleClose = () => {
    setInternalIsOpen(false);
    if (controlledOnClose) {
      controlledOnClose();
    }
  };

  useEffect(() => {
    const handleOpenEvent = () => {
      if (intakeIsClosedState) return;
      setInternalIsOpen(true);
    };
    const handleCloseEvent = () => setInternalIsOpen(false);

    window.addEventListener('open-contact-modal', handleOpenEvent);
    window.addEventListener('close-contact-modal', handleCloseEvent);

    return () => {
      window.removeEventListener('open-contact-modal', handleOpenEvent);
      window.removeEventListener('close-contact-modal', handleCloseEvent);
    };
  }, []);

  // Close on Escape key & freeze body scroll when modal is open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_name.trim() || !formData.client_email.trim() || !formData.problem_statement.trim()) {
      setStatus('error');
      setErrorMessage('Please provide your name, email, and project scope.');
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    const res = await submitTedoraLead(formData);
    if (res.success) {
      setStatus('success');
      setFormData({
        client_name: '',
        client_email: '',
        phone_number: '',
        company_name: '',
        budget_range: '10k-25k',
        problem_statement: '',
      });
    } else {
      setStatus('error');
      setErrorMessage(res.error || 'Failed to submit inquiry. Please try again.');
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      className="fixed inset-0 h-[100dvh] z-[999999] flex items-center justify-center bg-black/85 backdrop-blur-md transition-opacity duration-200"
      onClick={handleClose}
      style={{
        padding: 'max(0.75rem, env(safe-area-inset-top, 0px)) 0.75rem max(0.75rem, env(safe-area-inset-bottom, 0px))',
        WebkitBackdropFilter: 'blur(8px)',
      }}
    >
      {/* Modal Dialog Card */}
      <div
        className="relative w-full max-w-4xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#080d0a] border border-[#223826] shadow-[0_0_60px_rgba(208,254,22,0.14)] text-[#f1f5f2] transition-all transform scale-100"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: '#080d0a',
          borderColor: '#223826',
          boxShadow: '0 0 60px rgba(208, 254, 22, 0.14)',
          borderRadius: '1.25rem',
          scrollbarWidth: 'thin',
          scrollbarColor: '#223826 #080d0a',
        }}
      >
        {/* Decorative corner plus icons */}
        <PlusIcon className="absolute top-2 left-2 h-5 w-5 text-[#d0fe16]/40 pointer-events-none" />
        <PlusIcon className="absolute bottom-2 left-2 h-5 w-5 text-[#d0fe16]/40 pointer-events-none" />
        <PlusIcon className="absolute bottom-2 right-2 h-5 w-5 text-[#d0fe16]/40 pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close modal"
          className="absolute top-3 right-3 z-30 inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#121c15] border border-[#243a29] text-white/70 hover:text-[#d0fe16] hover:bg-[#18271e] hover:border-[#d0fe16]/60 transition-all active:scale-95 cursor-pointer shadow-md"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-5 min-h-[480px]">
          {/* Left Column: Context & Tedora Info */}
          <div className="md:col-span-2 p-6 sm:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#1a2c1f] bg-gradient-to-b from-[#0c140f] to-[#080d0a]">
            <div className="space-y-4">
              <h2
                id="contact-modal-title"
                className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight pr-12 md:pr-0"
                style={{ fontFamily: '"Mounsta Regular", "Mona Sans", sans-serif' }}
              >
                Request Sprint Intake &amp; Brief
              </h2>

              <p className="text-sm text-neutral-400 leading-relaxed">
                Have a mission-critical platform to launch, a complex backend to scale, or need principal engineering advisory? Brief us below or reach out directly.
              </p>

              <div className="pt-4 space-y-3">
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#101b13]/80 border border-[#1d3022]">
                  <div className="p-2 rounded-md bg-[#1a2b1f] text-[#d0fe16]">
                    <MailIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-semibold">Direct Email</div>
                    <a href="mailto:contact@tedoraltd.com" className="text-xs text-white hover:text-[#d0fe16] transition-colors">
                      contact@tedoraltd.com
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#101b13]/80 border border-[#1d3022]">
                  <div className="p-2 rounded-md bg-[#1a2b1f] text-[#d0fe16]">
                    <PhoneIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-semibold flex items-center gap-2">
                      <span>WhatsApp Fast-Track</span>
                      <span className="text-[9px] px-1.5 py-0.2 bg-[#d0fe16]/20 text-[#d0fe16] rounded-full font-bold">Instant</span>
                    </div>
                    <a
                      href="https://wa.me/254715996213?text=Hi%20Tedora%20Team%2C%20I%20would%20like%20to%20discuss%20a%20project%20sprint"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-white hover:text-[#d0fe16] transition-colors"
                    >
                      +254 715 996 213 / +254 706 353 253
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#101b13]/80 border border-[#1d3022]">
                  <div className="p-2 rounded-md bg-[#1a2b1f] text-[#d0fe16]">
                    <MapPinIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-semibold">Headquarters</div>
                    <div className="text-xs text-white">
                      Nairobi, Kenya • Global Delivery
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#18281c] text-xs text-neutral-400">
              Response within 1 business day
            </div>
          </div>

          {/* Right Column: Form */}
          <div className="md:col-span-3 p-6 sm:p-8 bg-[#090e0b] flex flex-col justify-center">
            {status === 'success' ? (
              <div className="py-8 text-center space-y-4">
                <div className="inline-flex p-3 rounded-full bg-[#d0fe16]/15 text-[#d0fe16] border border-[#d0fe16]/30">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-bold text-white">Inquiry Received ✓</h3>
                <p className="text-sm text-neutral-400 max-w-sm mx-auto leading-relaxed">
                  Thank you! Your strategic brief has been dispatched directly to Tedora Limited engineers and logged to our admin console.
                </p>
                <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => setStatus('idle')}
                    className="px-4 py-2 rounded-lg bg-[#132017] border border-[#233a2a] text-xs font-semibold text-[#d0fe16] hover:bg-[#1b2d20] transition-colors cursor-pointer"
                  >
                    Submit Another Inquiry
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 rounded-lg bg-[#d0fe16] text-black text-xs font-bold hover:bg-[#bde811] transition-colors cursor-pointer"
                  >
                    Close Modal
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="client_name" className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
                      Full Name *
                    </label>
                    <input
                      id="client_name"
                      name="client_name"
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      placeholder="e.g. Lincoln M."
                      value={formData.client_name}
                      onChange={handleChange}
                      required
                      className="w-full h-11 sm:h-10 px-3 py-2 rounded-lg bg-[#0f1712] border border-[#243a29] text-base sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#d0fe16] focus:ring-1 focus:ring-[#d0fe16] transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="client_email" className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
                      Email Address *
                    </label>
                    <input
                      id="client_email"
                      name="client_email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      enterKeyHint="next"
                      placeholder="you@company.com"
                      value={formData.client_email}
                      onChange={handleChange}
                      required
                      className="w-full h-11 sm:h-10 px-3 py-2 rounded-lg bg-[#0f1712] border border-[#243a29] text-base sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#d0fe16] focus:ring-1 focus:ring-[#d0fe16] transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="phone_number" className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="phone_number"
                      name="phone_number"
                      type="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      placeholder="+254 700 000 000"
                      value={formData.phone_number}
                      onChange={handleChange}
                      className="w-full h-11 sm:h-10 px-3 py-2 rounded-lg bg-[#0f1712] border border-[#243a29] text-base sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#d0fe16] focus:ring-1 focus:ring-[#d0fe16] transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="company_name" className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
                      Company / Organization
                    </label>
                    <input
                      id="company_name"
                      name="company_name"
                      type="text"
                      autoComplete="organization"
                      enterKeyHint="next"
                      placeholder="Company or NGO"
                      value={formData.company_name}
                      onChange={handleChange}
                      className="w-full h-11 sm:h-10 px-3 py-2 rounded-lg bg-[#0f1712] border border-[#243a29] text-base sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#d0fe16] focus:ring-1 focus:ring-[#d0fe16] transition-colors"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="budget_range" className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
                    Estimated Project Budget
                  </label>
                  <select
                    id="budget_range"
                    name="budget_range"
                    value={formData.budget_range}
                    onChange={handleChange}
                    className="w-full h-11 sm:h-10 px-3 py-2 rounded-lg bg-[#0f1712] border border-[#243a29] text-base sm:text-sm text-white focus:outline-none focus:border-[#d0fe16] focus:ring-1 focus:ring-[#d0fe16] transition-colors"
                  >
                    <option value="5k-10k" className="bg-[#0f1712] text-white">KES 50,000 – KES 100,000 (~$500 – $1,000)</option>
                    <option value="10k-25k" className="bg-[#0f1712] text-white">KES 100,000 – KES 250,000 (~$1,000 – $2,500)</option>
                    <option value="25k-50k" className="bg-[#0f1712] text-white">KES 250,000 – KES 500,000 (~$2,500 – $5,000)</option>
                    <option value="50k-75k" className="bg-[#0f1712] text-white">KES 500,000 – KES 750,000 (~$5,000 – $7,500)</option>
                    <option value="75k+" className="bg-[#0f1712] text-white">KES 750,000+ Enterprise Tier (~$7,500+)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="problem_statement" className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
                    Project Scope / Challenge *
                  </label>
                  <textarea
                    id="problem_statement"
                    name="problem_statement"
                    enterKeyHint="send"
                    placeholder="Describe what you need built, scaled, or audited (timeline, stack, deliverables)..."
                    value={formData.problem_statement}
                    onChange={handleChange}
                    rows={3}
                    required
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0f1712] border border-[#243a29] text-base sm:text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#d0fe16] focus:ring-1 focus:ring-[#d0fe16] transition-colors resize-none"
                  />
                </div>

                {status === 'error' && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-red-300 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="w-full py-3 px-5 rounded-xl bg-[#d0fe16] text-black font-extrabold text-sm sm:text-base tracking-wide hover:bg-[#bde811] shadow-[0_0_25px_rgba(208,254,22,0.3)] transition-all transform hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {status === 'submitting' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-black" />
                      <span>Transmitting Sprint Brief...</span>
                    </>
                  ) : (
                    <span>Submit Sprint Brief &amp; Secure Intake Slot →</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
