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

export type ContributionDay = { date: string; count: number };

/**
 * Aggregate daily contribution counts across active portfolio projects.
 * Returns [] when Supabase is offline or the tables are empty — the skyline
 * falls back to a seeded demo year in that case.
 */
export async function fetchProjectContributions(): Promise<ContributionDay[]> {
  if (!supabase) return [];
  try {
    const { data: projects, error: pErr } = await supabase
      .from("tedora_portfolio_projects")
      .select("id")
      .eq("is_active", true);
    if (pErr || !projects?.length) return [];

    const ids = projects.map((p) => p.id as string);
    const { data: rows, error: cErr } = await supabase
      .from("tedora_project_contributions")
      .select("day, count")
      .in("project_id", ids);
    if (cErr || !rows?.length) return [];

    const byDay = new Map<string, number>();
    for (const row of rows) {
      const day = String(row.day).slice(0, 10);
      const n = Number(row.count);
      if (!day || !(n > 0)) continue;
      byDay.set(day, (byDay.get(day) ?? 0) + n);
    }
    return Array.from(byDay.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  } catch (err) {
    console.warn("[fetchProjectContributions]", err);
    return [];
  }
}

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
      console.error('[submitTedoraLead] Supabase client not initialized. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return { success: false, error: 'Database service is temporarily unavailable. Please email us directly.' };
    }

    let fullProblemStatement = lead.problem_statement || '';
    const phone = lead.phone_number?.trim() || null;
    if (phone) {
      fullProblemStatement = `[Phone / WhatsApp: ${phone}]\n\n${fullProblemStatement}`;
    }

    const dbPayload: Record<string, any> = {
      client_name: lead.client_name.trim(),
      client_email: lead.client_email.trim(),
      problem_statement: fullProblemStatement.trim(),
      phone: phone,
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

export interface SprintApplicationPayload {
  full_name: string;
  whatsapp_number: string;
  email: string;
  primary_track: string;
  skill_level: string;
  primary_goal: string;
  weekly_availability: string;
}

export async function submitSprintApplication(payload: SprintApplicationPayload): Promise<{ success: boolean; error?: string }> {
  try {
    if (!supabase) {
      console.error('[submitSprintApplication] Supabase client not initialized. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return { success: false, error: 'Database service is temporarily unavailable. Please reach out via WhatsApp directly.' };
    }

    const dbPayload = {
      full_name: payload.full_name.trim(),
      whatsapp_number: payload.whatsapp_number.trim(),
      email: payload.email.trim().toLowerCase(),
      primary_track: payload.primary_track,
      skill_level: payload.skill_level,
      primary_goal: payload.primary_goal,
      weekly_availability: payload.weekly_availability,
    };

    const timeoutPromise = new Promise<{ error: Error }>((_, reject) => {
      setTimeout(() => reject(new Error('Request timed out. Please try again or reach out on WhatsApp.')), 15000);
    });

    const insertPromise = supabase
      .from('tedora_sprint_applications')
      .insert([dbPayload]);

    const result: any = await Promise.race([insertPromise, timeoutPromise]);
    if (result?.error) {
      throw result.error;
    }

    return { success: true };
  } catch (err: any) {
    console.error('[submitSprintApplication] Submission failed:', err);
    return {
      success: false,
      error: err.message || 'Failed to submit application. Please try again.',
    };
  }
}
