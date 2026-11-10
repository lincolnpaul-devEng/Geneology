import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = (import.meta as any).env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

let client: SupabaseClient | null = null;
if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  try {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch (err) {
    console.warn('[supabase] Failed to initialize client:', err);
  }
} else {
  console.warn('[supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
}

export const supabase = client;

export interface TedoraLeadPayload {
  client_name: string;
  client_email: string;
  phone_number?: string;
  company_name?: string;
  budget_range?: string;
  problem_statement: string;
  goals?: string;
  timeline?: string;
  target_audience?: string;
}

export async function submitTedoraLead(lead: TedoraLeadPayload): Promise<{ success: boolean; error?: string }> {
  try {
    if (!supabase) {
      // Local fallback / logging when keys are not configured in dev
      console.info('[submitTedoraLead] Supabase not connected. Logging lead locally:', lead);
      return { success: true };
    }

    // Embed phone_number into problem_statement since the database table
    // tedora_leads does not have a separate phone_number column
    let fullProblemStatement = lead.problem_statement || '';
    if (lead.phone_number && lead.phone_number.trim()) {
      fullProblemStatement = `[Phone / WhatsApp: ${lead.phone_number.trim()}]\n\n${fullProblemStatement}`;
    }

    // Only send columns that exist in the tedora_leads table schema
    const dbPayload: Record<string, any> = {
      client_name: lead.client_name.trim(),
      client_email: lead.client_email.trim(),
      problem_statement: fullProblemStatement.trim(),
    };

    if (lead.company_name && lead.company_name.trim()) {
      dbPayload.company_name = lead.company_name.trim();
    }
    if (lead.budget_range && lead.budget_range.trim()) {
      dbPayload.budget_range = lead.budget_range.trim();
    }
    if (lead.goals && lead.goals.trim()) {
      dbPayload.goals = lead.goals.trim();
    }
    if (lead.timeline && lead.timeline.trim()) {
      dbPayload.timeline = lead.timeline.trim();
    }
    if (lead.target_audience && lead.target_audience.trim()) {
      dbPayload.target_audience = lead.target_audience.trim();
    }

    const timeoutPromise = new Promise<{ error: Error }>((_, reject) => {
      setTimeout(() => reject(new Error('Request timed out')), 15000);
    });

    const insertPromise = supabase
      .from('tedora_leads')
      .insert([dbPayload]);

    const result: any = await Promise.race([insertPromise, timeoutPromise]);
    if (result?.error) {
      throw result.error;
    }

    return { success: true };
  } catch (err: any) {
    console.error('[submitTedoraLead] Submission failed:', err);
    return {
      success: false,
      error: err.message || 'Failed to submit inquiry. Please try again.',
    };
  }
}
