import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, ArrowRight, Lock } from 'lucide-react';
import { useIntake } from '@/context/IntakeContext';
import { submitSprintApplication, type SprintApplicationPayload } from '@/lib/supabase';

interface SprintContactFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
  className?: string;
  isModal?: boolean;
}

export function SprintContactForm({ onSuccess, onCancel, className = '', isModal = false }: SprintContactFormProps) {
  const { isClosed } = useIntake();
  const [formData, setFormData] = useState<SprintApplicationPayload>({
    full_name: '',
    whatsapp_number: '',
    email: '',
    primary_track: 'Software & AI Engineering',
    skill_level: 'Beginner',
    primary_goal: 'Learn a high-income skill',
    weekly_availability: '10–20 hrs/week',
  });

  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSelectField = (field: keyof SprintApplicationPayload, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.full_name.trim()) {
      setStatus('error');
      setErrorMessage('Please provide your full name.');
      return;
    }
    if (!formData.whatsapp_number.trim() || formData.whatsapp_number.trim().length < 7) {
      setStatus('error');
      setErrorMessage('Please provide a valid WhatsApp number including your country code (e.g. +254 700 000 000).');
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      setStatus('error');
      setErrorMessage('Please provide a valid email address.');
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    const res = await submitSprintApplication(formData);
    if (res.success) {
      setStatus('success');
      if (onSuccess) {
        onSuccess();
      }
    } else {
      setStatus('error');
      setErrorMessage(res.error || 'Failed to submit application. Please try again.');
    }
  };

  if (status === 'success') {
    const waLink = `https://wa.me/254715996213?text=Hi%20Lincoln%2C%20I%20just%20completed%20my%20Sprint%20Intake%20form%20for%20the%20${encodeURIComponent(formData.primary_track)}%20track.%20My%20name%20is%20${encodeURIComponent(formData.full_name)}.`;

    return (
      <div className="py-6 px-2 text-center space-y-5 animate-in fade-in duration-200">
        <div className="inline-flex p-3 rounded-full bg-[#ffd000]/15 text-[#ffd000] border border-[#ffd000]/30 shadow-[0_0_25px_rgba(255,208,0,0.25)]">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Application Received
          </h3>
          <p className="text-xs sm:text-sm text-[#afafaf] max-w-md mx-auto leading-relaxed">
            Thank you, <span className="text-[#ffd000] font-semibold">{formData.full_name}</span>. Your application for the{' '}
            <span className="text-white font-semibold">{formData.primary_track}</span> track has been recorded.
            Your WhatsApp cohort invitation link and login instructions will be sent to{' '}
            <span className="text-white font-semibold">{formData.email}</span>.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#121117] border border-white/10 max-w-md mx-auto text-left text-xs space-y-2 text-neutral-300 shadow-inner">
          <div className="flex justify-between items-center py-1 border-b border-white/5">
            <span className="text-[#afafaf]">Track</span>
            <span className="text-[#ffd000] font-semibold">{formData.primary_track}</span>
          </div>
          <div className="flex justify-between items-center py-1 border-b border-white/5">
            <span className="text-[#afafaf]">Skill Level</span>
            <span className="text-white font-medium">{formData.skill_level}</span>
          </div>
          <div className="flex justify-between items-center py-1">
            <span className="text-[#afafaf]">Weekly Availability</span>
            <span className="text-white font-medium">{formData.weekly_availability}</span>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center items-center max-w-md mx-auto">
          {/* Golden Sprint Action Button */}
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative cursor-pointer overflow-hidden p-[1.4px] rounded-2xl bg-[rgb(59,59,59)] shadow-[0_4px_25px_rgba(255,251,0,0.25)] hover:shadow-[0_6px_30px_rgba(255,251,0,0.45)] transition-all duration-200 active:scale-[0.99] w-full sm:w-auto no-underline"
          >
            <div className="relative z-[4] w-full flex items-center justify-center gap-2 px-6 py-3 rounded-[15.5px] [background:linear-gradient(290deg,rgb(254,255,173)_0%,rgb(255,251,0)_30.2858%,rgb(254,255,173)_67.2878%,rgb(255,251,0)_100%)] overflow-hidden">
              <div className="z-[1] w-[77px] h-[41px] absolute top-[calc(118.182%_-_20.5px)] left-[calc(8.82353%_-_38.5px)] overflow-hidden blur-[10px] opacity-[0.41] rounded-[999px] [background:radial-gradient(50%_50%,rgb(0,0,0)_0%,rgba(0,0,0,0)_100%)] pointer-events-none" />
              <div className="z-[1] w-[92px] h-10 absolute top-[calc(2.22045e-14%_-_20px)] left-[calc(74.9035%_-_46px)] overflow-hidden blur-[10px] opacity-100 rounded-[999px] [background:radial-gradient(50%_50%,rgb(246,255,71)_0%,rgba(0,0,0,0)_100%)] pointer-events-none" />
              <span className="text-black font-extrabold text-xs sm:text-sm tracking-wide z-[2] uppercase [font-family:'Inter',sans-serif]">
                Connect on WhatsApp
              </span>
              <ArrowRight className="w-4 h-4 text-black stroke-[2.5] z-[2] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="z-[1] w-[95px] h-9 absolute top-[-19px] right-[-17px] overflow-hidden bg-[rgb(255,252,153)] blur-sm opacity-100 pointer-events-none" />
            <div className="z-[1] w-[54px] h-[46px] absolute bottom-[-18px] left-[-22px] overflow-hidden bg-[rgb(253,255,207)] blur-sm opacity-100 pointer-events-none" />
          </a>

          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-5 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs sm:text-sm font-semibold text-neutral-300 hover:text-white transition-colors cursor-pointer"
            >
              Close
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStatus('idle')}
              className="w-full sm:w-auto px-5 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs sm:text-sm font-semibold text-neutral-300 hover:text-white transition-colors cursor-pointer"
            >
              Submit Another Application
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-5 text-left ${className}`}>
      {/* Category 1: Identity & Routing Basics */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ffd000]" />
          <span className="text-xs font-bold text-[#ffd000] uppercase tracking-wider">
            1. Identity &amp; Contact
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="full_name" className="text-xs font-medium text-neutral-300">
              Full Name <span className="text-[#ffd000]">*</span>
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              placeholder="e.g. Alex Mutua"
              value={formData.full_name}
              onChange={handleChange}
              required
              className="w-full h-10 px-3.5 py-2 rounded-xl bg-[#121117] border border-white/10 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#ffd000] focus:ring-1 focus:ring-[#ffd000]/40 transition-colors shadow-inner"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-xs font-medium text-neutral-300">
              Email Address <span className="text-[#ffd000]">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="name@company.com"
              value={formData.email}
              onChange={handleChange}
              required
              className="w-full h-10 px-3.5 py-2 rounded-xl bg-[#121117] border border-white/10 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#ffd000] focus:ring-1 focus:ring-[#ffd000]/40 transition-colors shadow-inner"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="whatsapp_number" className="text-xs font-medium text-neutral-300">
              WhatsApp Phone Number <span className="text-[#ffd000]">*</span>
            </label>
            <span className="text-[11px] text-[#afafaf]">Include country code</span>
          </div>
          <input
            id="whatsapp_number"
            name="whatsapp_number"
            type="tel"
            placeholder="+254 700 000 000"
            value={formData.whatsapp_number}
            onChange={handleChange}
            required
            className="w-full h-10 px-3.5 py-2 rounded-xl bg-[#121117] border border-white/10 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#ffd000] focus:ring-1 focus:ring-[#ffd000]/40 transition-colors shadow-inner"
          />
        </div>
      </div>

      {/* Category 2: Skill & Role Segmentation */}
      <div className="space-y-3 pt-3 border-t border-white/10">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ffd000]" />
          <span className="text-xs font-bold text-[#ffd000] uppercase tracking-wider">
            2. Track &amp; Skill Level
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-neutral-300">
            Primary Track / Interest <span className="text-[#ffd000]">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { id: 'Software & AI Engineering', label: 'Software & AI Engineering', desc: 'Fullstack, Python, Agentic AI, APIs' },
              { id: 'Sales & Client Outreach', label: 'Sales & Client Outreach', desc: 'B2B pipelines, closing, high-ticket deal flow' },
              { id: 'Content & Video Editing', label: 'Content & Video Editing', desc: 'Short-form, brand scaling, visual storytelling' },
              { id: 'Operations & Data', label: 'Operations & Data', desc: 'Systems automation, data pipelines, scaling' },
            ].map((track) => {
              const isSelected = formData.primary_track === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectField('primary_track', track.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[rgba(255,208,0,0.08)] border-[#ffd000] text-white shadow-[0_0_15px_rgba(255,208,0,0.18)]'
                      : 'bg-[#121117]/80 border-white/10 text-neutral-300 hover:border-white/25 hover:bg-[#181722]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${isSelected ? 'text-[#ffd000]' : 'text-white'}`}>
                      {track.label}
                    </span>
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'border-[#ffd000] bg-[#ffd000]' : 'border-neutral-600 bg-transparent'
                      }`}
                    >
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[#0a090d]" />}
                    </div>
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-1">{track.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-neutral-300">
            Current Skill Level <span className="text-[#ffd000]">*</span>
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#121117] border border-white/10 rounded-xl">
            {[
              { id: 'Beginner', label: 'Beginner', desc: 'Fundamentals' },
              { id: 'Intermediate', label: 'Intermediate', desc: 'Prior builds' },
              { id: 'Builder', label: 'Builder', desc: 'Production-ready' },
            ].map((lvl) => {
              const isSelected = formData.skill_level === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => handleSelectField('skill_level', lvl.id)}
                  className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[linear-gradient(290deg,rgb(254,255,173)_0%,rgb(255,251,0)_30%,rgb(254,255,173)_70%,rgb(255,251,0)_100%)] text-black font-bold shadow-[0_2px_10px_rgba(255,240,0,0.25)]'
                      : 'text-neutral-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <div className="text-xs font-bold">{lvl.label}</div>
                  <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-neutral-900 font-medium' : 'text-neutral-500'}`}>
                    {lvl.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category 3: Commitment & Monetization Signals */}
      <div className="space-y-3 pt-3 border-t border-white/10">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ffd000]" />
          <span className="text-xs font-bold text-[#ffd000] uppercase tracking-wider">
            3. Goal &amp; Availability
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="primary_goal" className="text-xs font-medium text-neutral-300">
              Primary Goal <span className="text-[#ffd000]">*</span>
            </label>
            <select
              id="primary_goal"
              name="primary_goal"
              value={formData.primary_goal}
              onChange={handleChange}
              className="w-full h-10 px-3.5 py-2 rounded-xl bg-[#121117] border border-white/10 text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-[#ffd000] focus:ring-1 focus:ring-[#ffd000]/40 transition-colors cursor-pointer shadow-inner"
            >
              <option value="Learn a high-income skill" className="bg-[#0a090d] text-white">
                Learn a high-income skill
              </option>
              <option value="Build a startup with the team" className="bg-[#0a090d] text-white">
                Build a startup with the team
              </option>
              <option value="Earn through client commissions" className="bg-[#0a090d] text-white">
                Earn through client commissions
              </option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="weekly_availability" className="text-xs font-medium text-neutral-300">
              Weekly Availability <span className="text-[#ffd000]">*</span>
            </label>
            <select
              id="weekly_availability"
              name="weekly_availability"
              value={formData.weekly_availability}
              onChange={handleChange}
              className="w-full h-10 px-3.5 py-2 rounded-xl bg-[#121117] border border-white/10 text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-[#ffd000] focus:ring-1 focus:ring-[#ffd000]/40 transition-colors cursor-pointer shadow-inner"
            >
              <option value="5–10 hrs/week" className="bg-[#0a090d] text-white">
                5–10 hrs/week (Part-time)
              </option>
              <option value="10–20 hrs/week" className="bg-[#0a090d] text-white">
                10–20 hrs/week (Dedicated)
              </option>
              <option value="20+ hrs/week" className="bg-[#0a090d] text-white">
                20+ hrs/week (Full commitment)
              </option>
            </select>
          </div>
        </div>
      </div>

      {status === 'error' && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs shadow-inner">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Form Action Buttons */}
      <div className="pt-3 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-white/10">
        <p className="text-[11px] text-[#afafaf] text-center sm:text-left">
          Questions? WhatsApp <a href="https://wa.me/254715996213" target="_blank" rel="noopener noreferrer" className="text-[#ffd000] hover:underline font-medium">+254 715 996 213</a>
        </p>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs sm:text-sm font-semibold text-neutral-300 hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}

          {/* Action Button: Locked if time is up, otherwise Golden Sprint Button */}
          {isClosed ? (
            <div
              className="group relative cursor-not-allowed select-none overflow-hidden p-[1.4px] rounded-2xl bg-neutral-800/80 border border-neutral-700/80 shadow-none w-full sm:w-auto"
              aria-disabled="true"
              title="Cohort intake has closed"
            >
              <div className="relative z-[4] w-full flex items-center justify-center gap-2 px-6 py-3 rounded-[15.5px] bg-[#121117] text-neutral-400">
                <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="font-extrabold text-xs sm:text-sm tracking-wide text-neutral-300 uppercase [font-family:'Manrope',sans-serif]">
                  INTAKE CLOSED • LOCKED
                </span>
              </div>
            </div>
          ) : (
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="group relative cursor-pointer overflow-hidden p-[1.4px] rounded-2xl bg-[rgb(59,59,59)] shadow-[0_4px_25px_rgba(255,251,0,0.25)] hover:shadow-[0_6px_30px_rgba(255,251,0,0.45)] transition-all duration-200 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
            >
              <div className="relative z-[4] w-full flex items-center justify-center gap-2 px-7 py-3 rounded-[15.5px] [background:linear-gradient(290deg,rgb(254,255,173)_0%,rgb(255,251,0)_30.2858%,rgb(254,255,173)_67.2878%,rgb(255,251,0)_100%)] overflow-hidden">
                <div className="z-[1] w-[77px] h-[41px] absolute top-[calc(118.182%_-_20.5px)] left-[calc(8.82353%_-_38.5px)] overflow-hidden blur-[10px] opacity-[0.41] rounded-[999px] [background:radial-gradient(50%_50%,rgb(0,0,0)_0%,rgba(0,0,0,0)_100%)] pointer-events-none" />
                <div className="z-[1] w-[92px] h-10 absolute top-[calc(2.22045e-14%_-_20px)] left-[calc(74.9035%_-_46px)] overflow-hidden blur-[10px] opacity-100 rounded-[999px] [background:radial-gradient(50%_50%,rgb(246,255,71)_0%,rgba(0,0,0,0)_100%)] pointer-events-none" />

                {status === 'submitting' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black z-[2]" />
                    <span className="text-black font-extrabold text-xs sm:text-sm tracking-wide z-[2] uppercase [font-family:'Inter',sans-serif]">
                      Submitting...
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-black font-extrabold text-xs sm:text-sm tracking-wide z-[2] uppercase [font-family:'Inter',sans-serif]">
                      Submit Application
                    </span>
                    <ArrowRight className="w-4 h-4 text-black stroke-[2.5] z-[2] group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </div>
              <div className="z-[1] w-[95px] h-9 absolute top-[-19px] right-[-17px] overflow-hidden bg-[rgb(255,252,153)] blur-sm opacity-100 pointer-events-none" />
              <div className="z-[1] w-[54px] h-[46px] absolute bottom-[-18px] left-[-22px] overflow-hidden bg-[rgb(253,255,207)] blur-sm opacity-100 pointer-events-none" />
              <div className="z-[1] w-10 h-[34px] absolute bottom-[-17px] left-[-22px] overflow-hidden bg-[rgb(255,252,153)] blur-sm opacity-100 pointer-events-none" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
