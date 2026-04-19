// scratch/check-db.js
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '../.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

async function check() {
  console.log('--- Database Audit ---');
  console.log('URL:', process.env.VITE_SUPABASE_URL);

  const { data: admins, error: adminErr } = await supabase
    .from('tedora_admins')
    .select('*');

  if (adminErr) {
    console.error('[Error] fetching tedora_admins:', adminErr.message);
    if (adminErr.message.includes('not found')) {
      console.log('>> TABLE DOES NOT EXIST OR IS PRIVATE.');
    }
  } else {
    console.log('[Success] Found admins:', admins.length);
    admins.forEach(a => console.log(' - Email:', a.email));
  }

  const { data: leads, error: leadErr } = await supabase
    .from('tedora_leads')
    .select('count', { count: 'exact', head: true });

  if (leadErr) {
    console.error('[Error] fetching tedora_leads:', leadErr.message);
  } else {
    console.log('[Success] Found leads:', leads.count);
  }
}

check();
