import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { submitSprintApplication, type SprintApplicationPayload } from '@/lib/supabase';

interface SprintContactFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
  className?: string;
  isModal?: boolean;
}

export function SprintContactForm({ onSuccess, onCancel, className = '', isModal = false }: SprintContactFormProps) {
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
    const waLink = `https://wa.me/254706353253?text=Hi%20Lincoln%2C%20I%20just%20completed%20my%20Sprint%20Intake%20form%20for%20the%20${encodeURIComponent(formData.primary_track)}%20track.%20My%20name%20is%20${encodeURIComponent(formData.full_name)}.`;

    return (
      <div className="py-6 px-2 text-center space-y-5 animate-in fade-in duration-200">
        <div className="inline-flex p-3 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
            Application Received
          </h3>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-md mx-auto leading-relaxed">
            Thank you, <span className="text-white font-medium">{formData.full_name}</span>. Your application for the{' '}
            <span className="text-white font-medium">{formData.primary_track}</span> track has been recorded.
            Your WhatsApp cohort invitation link and login instructions will be sent to{' '}
            <span className="text-white font-medium">{formData.email}</span>.
          </p>
        </div>

        <div className="p-4 rounded-lg bg-neutral-950 border border-neutral-800 max-w-md mx-auto text-left text-xs space-y-2 text-neutral-300">
          <div className="flex justify-between items-center py-0.5 border-b border-neutral-800/80">
            <span className="text-neutral-500">Track</span>
            <span className="text-neutral-200 font-medium">{formData.primary_track}</span>
          </div>
          <div className="flex justify-between items-center py-0.5 border-b border-neutral-800/80">
            <span className="text-neutral-500">Skill Level</span>
            <span className="text-neutral-200 font-medium">{formData.skill_level}</span>
          </div>
          <div className="flex justify-between items-center py-0.5">
            <span className="text-neutral-500">Weekly Availability</span>
            <span className="text-neutral-200 font-medium">{formData.weekly_availability}</span>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-white text-neutral-950 font-medium text-xs sm:text-sm hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2 cursor-pointer no-underline"
          >
            <span>Connect on WhatsApp</span>
            <ArrowRight className="w-4 h-4" />
          </a>
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-neutral-800 text-xs sm:text-sm font-medium text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Close
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStatus('idle')}
              className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-neutral-800 text-xs sm:text-sm font-medium text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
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
        <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
          1. Identity &amp; Contact
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="full_name" className="text-xs font-medium text-neutral-300">
              Full Name <span className="text-neutral-500">*</span>
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              placeholder="e.g. Alex Mutua"
              value={formData.full_name}
              onChange={handleChange}
              required
              className="w-full h-9 px-3 py-1.5 rounded-md bg-neutral-950 border border-neutral-800 text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-xs font-medium text-neutral-300">
              Email Address <span className="text-neutral-500">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="name@company.com"
              value={formData.email}
              onChange={handleChange}
              required
              className="w-full h-9 px-3 py-1.5 rounded-md bg-neutral-950 border border-neutral-800 text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 transition-colors"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="whatsapp_number" className="text-xs font-medium text-neutral-300">
              WhatsApp Phone Number <span className="text-neutral-500">*</span>
            </label>
            <span className="text-[11px] text-neutral-500">Include country code</span>
          </div>
          <input
            id="whatsapp_number"
            name="whatsapp_number"
            type="tel"
            placeholder="+254 700 000 000"
            value={formData.whatsapp_number}
            onChange={handleChange}
            required
            className="w-full h-9 px-3 py-1.5 rounded-md bg-neutral-950 border border-neutral-800 text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 transition-colors"
          />
        </div>
      </div>

      {/* Category 2: Skill & Role Segmentation */}
      <div className="space-y-3 pt-2 border-t border-neutral-800">
        <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
          2. Track &amp; Skill Level
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-neutral-300">
            Primary Track / Interest <span className="text-neutral-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-neutral-800/70 border-neutral-400 text-white'
                      : 'bg-neutral-950/60 border-neutral-800 text-neutral-300 hover:border-neutral-700 hover:bg-neutral-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{track.label}</span>
                    <div
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'border-white bg-white' : 'border-neutral-600 bg-transparent'
                      }`}
                    >
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-neutral-950" />}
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
            Current Skill Level <span className="text-neutral-500">*</span>
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-950 border border-neutral-800 rounded-lg">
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
                  className={`py-2 px-2 rounded-md text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-800 text-white font-medium shadow-xs border border-neutral-700/60'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <div className="text-xs font-semibold">{lvl.label}</div>
                  <div className="text-[10px] text-neutral-500 mt-0.5">{lvl.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category 3: Commitment & Monetization Signals */}
      <div className="space-y-3 pt-2 border-t border-neutral-800">
        <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
          3. Goal &amp; Availability
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="primary_goal" className="text-xs font-medium text-neutral-300">
              Primary Goal <span className="text-neutral-500">*</span>
            </label>
            <select
              id="primary_goal"
              name="primary_goal"
              value={formData.primary_goal}
              onChange={handleChange}
              className="w-full h-9 px-3 py-1.5 rounded-md bg-neutral-950 border border-neutral-800 text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 transition-colors"
            >
              <option value="Learn a high-income skill" className="bg-neutral-900 text-white">
                Learn a high-income skill
              </option>
              <option value="Build a startup with the team" className="bg-neutral-900 text-white">
                Build a startup with the team
              </option>
              <option value="Earn through client commissions" className="bg-neutral-900 text-white">
                Earn through client commissions
              </option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="weekly_availability" className="text-xs font-medium text-neutral-300">
              Weekly Availability <span className="text-neutral-500">*</span>
            </label>
            <select
              id="weekly_availability"
              name="weekly_availability"
              value={formData.weekly_availability}
              onChange={handleChange}
              className="w-full h-9 px-3 py-1.5 rounded-md bg-neutral-950 border border-neutral-800 text-xs sm:text-sm text-neutral-200 focus:outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-400 transition-colors"
            >
              <option value="5–10 hrs/week" className="bg-neutral-900 text-white">
                5–10 hrs/week (Part-time)
              </option>
              <option value="10–20 hrs/week" className="bg-neutral-900 text-white">
                10–20 hrs/week (Dedicated)
              </option>
              <option value="20+ hrs/week" className="bg-neutral-900 text-white">
                20+ hrs/week (Full commitment)
              </option>
            </select>
          </div>
        </div>
      </div>

      {status === 'error' && (
        <div className="flex items-center gap-2 p-3 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Form Action Buttons */}
      <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-neutral-800">
        <p className="text-[11px] text-neutral-500 text-center sm:text-left">
          Questions? WhatsApp <a href="https://wa.me/254706353253" target="_blank" rel="noopener noreferrer" className="text-neutral-400 hover:text-white underline">+254 706 353 253</a>
        </p>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-4 py-2 rounded-lg border border-neutral-800 text-xs sm:text-sm font-medium text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={status === 'submitting'}
            className="w-full sm:w-auto py-2 px-5 rounded-lg bg-white text-neutral-950 font-semibold text-xs sm:text-sm hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
          >
            {status === 'submitting' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-950" />
                <span>Submitting...</span>
              </>
            ) : (
              <span>Submit Application</span>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
