// supabase-config.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm'

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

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
  if (!email) return { isAuthorized: false, status: 'error' };
  
  const cleanEmail = email.trim().toLowerCase();

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('TIMEOUT')), 12000)
  );

  const checkPromise = (async () => {
    const { data, error } = await supabase
      .from('tedora_admins')
      .select('email')
      .ilike('email', cleanEmail)
      .maybeSingle();

    if (error) {
      const isLockError = error.message && (error.message.includes('Lock broken') || error.message.includes('was released because another request stole it'));
      if (isLockError && retryCount < 3) {
        await new Promise(r => setTimeout(r, 800));
        return isUserAdmin(cleanEmail, retryCount + 1);
      }
      throw error;
    }
    return !!data;
  })();

  try {
    const result = await Promise.race([checkPromise, timeoutPromise]);
    return { isAuthorized: result, status: 'success' };
  } catch (err) {
    if (err.message === 'TIMEOUT') {
      return { isAuthorized: false, status: 'timeout' };
    }
    console.error('[Auth] isUserAdmin failure:', err);
    return { isAuthorized: false, status: 'error' };
  }
}
