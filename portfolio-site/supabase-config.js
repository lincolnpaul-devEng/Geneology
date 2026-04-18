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

export async function isUserAdmin(email) {
  if (!email) return false;
  const { data, error } = await supabase
    .from('tedora_admins')
    .select('email')
    .eq('email', email)
    .maybeSingle();
  
  if (error) {
    console.error('Admin check error:', error);
    return false;
  }
  return !!data;
}
