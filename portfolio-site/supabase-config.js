// supabase-config.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

export async function fetchTedoraProjects() {
  const { data, error } = await supabase
    .from('tedora_projects')
    .select('*')
    .order('created_at', { ascending: false })
  
  if (error) {
    console.error('Error fetching projects:', error)
    return []
  }
  return data
}

export async function fetchTedoraInsights() {
  const { data, error } = await supabase
    .from('tedora_insights')
    .select('*')
    .order('created_at', { ascending: false })
  
  if (error) {
    console.error('Error fetching insights:', error)
    return []
  }
  return data
}

export async function isUserAdmin(email, retryCount = 0) {
  if (!email) return false;
  
  // Normalize email for comparison
  const cleanEmail = email.trim().toLowerCase();

  // Resilient timeout for varying network conditions
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('TIMEOUT')), 12000)
  );

  const checkPromise = (async () => {
    // Use .ilike for case-insensitive matching in Postgres
    console.log('[Auth] Querying tedora_admins for:', cleanEmail);
    const { data, error } = await supabase
      .from('tedora_admins')
      .select('email')
      .ilike('email', cleanEmail)
      .maybeSingle();

    if (error) {
      console.error('[Auth Cache Error]', error);
      if (error.message && error.message.includes('Lock broken') && retryCount < 2) {
        console.warn('Auth lock contention, retrying...');
        await new Promise(r => setTimeout(r, 1500));
        return isUserAdmin(cleanEmail, retryCount + 1);
      }
      throw error;
    }
    return !!data;
  })();

  try {
    const result = await Promise.race([checkPromise, timeoutPromise]);
    console.log('[Auth] Check resolved:', result);
    return result;
  } catch (err) {
    if (err.message === 'TIMEOUT') {
      console.warn('[Auth] Admin check timed out after 12s. Check your internet connection.');
    } else {
      console.error('[Auth] isUserAdmin failure details:', err);
    }
    // Return false to allow admin.html to handle the UI reset
    return false;
  }
}
