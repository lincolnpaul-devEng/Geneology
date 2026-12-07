/**
 * Client-safe WhatsApp prospect types and URL normalization helpers.
 * Zero server imports so both `'use client'` UI components and server agents can share it.
 */

export type WhatsAppProspectKind = 'prospect' | 'sprint' | 'funnel' | 'inbox_reply';

export type WhatsAppProspectAngle =
  | 'intro'
  | 'shorter'
  | 'question'
  | 'followup'
  | 'sprint_welcome';

export type WhatsAppThreadSnippet = {
  from: 'them' | 'me';
  text: string;
  ts: string;
  author?: string;
};

export type WhatsAppProspectContext = {
  leadId?: string;
  kind?: WhatsAppProspectKind;
  name?: string | null;
  phone: string;
  email?: string | null;
  company?: string | null;
  problem?: string | null;
  goals?: string | null;
  budget?: string | null;
  timeline?: string | null;
  address?: string | null;
  status?: string | null;
  priority?: string | null;
  primaryTrack?: string | null;
  skillLevel?: string | null;
  messages?: WhatsAppThreadSnippet[];
  angle?: WhatsAppProspectAngle;
  instruction?: string;
};

export type DraftWhatsAppResult = {
  draft: string;
  waUrl: string | null;
  normalizedPhone: string | null;
  usedFallback: boolean;
  rulesAppliedIds: number[];
  rulesAppliedCount: number;
  contextSummary: string;
  leadId: string | null;
  /** True when no draft was written because there is no evidence-backed business problem. */
  skipped?: boolean;
  skipReason?: string;
};

/**
 * Normalize a phone number into clean digits suitable for `wa.me/<digits>`.
 * Handles local Kenyan formats (`07...` / `01...`) using `defaultCountryCode` ('254')
 * as well as already internationalized numbers (`+254...`, `+1...`, etc.).
 */
export function normalizeWhatsAppPhone(
  phone: string | null | undefined,
  defaultCountryCode = '254',
): string | null {
  if (!phone) return null;
  let digits = String(phone).replace(/[^0-9]/g, '');
  if (!digits) return null;

  // Strip international dialing prefix "00" if present
  if (digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  }

  // Local 10-digit leading zero (e.g. 0712345678 / 0110222333)
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = `${defaultCountryCode}${digits.slice(1)}`;
  } else if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('1'))) {
    digits = `${defaultCountryCode}${digits}`;
  }

  if (digits.length < 7 || digits.length > 15) return null;
  return digits;
}

/**
 * Build a `https://wa.me/<digits>?text=<encoded>` link with optional pre-filled message.
 */
export function buildWhatsAppUrl(
  phone: string | null | undefined,
  text?: string | null,
  defaultCountryCode = '254',
): string | null {
  const digits = normalizeWhatsAppPhone(phone, defaultCountryCode);
  if (!digits) return null;
  const cleanText = typeof text === 'string' ? text.trim() : '';
  if (!cleanText) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(cleanText)}`;
}
