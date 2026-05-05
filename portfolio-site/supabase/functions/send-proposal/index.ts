import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// ============================================================================
// STRUCTURED LOGGING HELPER
// ============================================================================
interface LogEntry {
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
  context?: Record<string, unknown>;
}

async function logToSupabase(entry: LogEntry): Promise<void> {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      console.log(JSON.stringify(entry));
      return;
    }

    await fetch(`${supabaseUrl}/rest/v1/tedora_proposal_logs`, {
      method: 'POST',
      headers: {
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        timestamp: entry.timestamp,
        level: entry.level,
        message: entry.message,
        context: entry.context
      })
    });
  } catch (err) {
    console.log(JSON.stringify(entry));
  }
}

function log(level: 'INFO' | 'WARN' | 'ERROR', message: string, context?: Record<string, unknown>): void {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    context: context || {}
  };
  console.log(JSON.stringify(entry));
  logToSupabase(entry).catch(() => {});
}

// ============================================================================
// EMAIL TEMPLATE
// ============================================================================
// ============================================================================
// EMAIL TEMPLATES
// ============================================================================
function generateEmailHtml(name: string, proposalUrl: string, type: 'outreach' | 'proposal' | 'confirmation' | 'nudge'): string {
  const currentYear = new Date().getFullYear();
  
  let headline = "Project Proposal";
  let body = "";
  let buttonText = "Sign & Authorize Proposal";
  let finalUrl = proposalUrl;

  if (type === 'outreach') {
    headline = "Personal Outreach";
    body = `Thank you for your interest in Tedora Limited. We have received your inquiry and I wanted to personally reach out to start a conversation about your goals.`;
    buttonText = "View Our Services";
    finalUrl = "https://tedoraltd.com";
  } else if (type === 'proposal') {
    body = `Thank you for reaching out to Tedora Limited! We have carefully reviewed your request, and I have personally drafted a comprehensive proposal summarizing our understanding of your project requirements and the path forward.`;
  } else if (type === 'confirmation') {
    headline = "Proposal Accepted";
    body = `Congratulations ${name}! We have successfully received your digitally signed proposal and onboarding assets. Our team is now reviewing the details to initialize your project logistics. We are excited to begin this journey with you.`;
    buttonText = "View Final Proposal";
  } else if (type === 'nudge') {
    headline = "Status Update";
    body = `Hello ${name}, just checking in to see if you had any questions regarding the proposal we sent over. We are ready to begin once you have reviewed and authorized the details.`;
    buttonText = "Review Proposal";
  }
  
  return `
    <div style="font-family: 'Inter', sans-serif; color: #111; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
      <div style="background-color: #050505; color: #fff; padding: 20px; text-align: center;">
        <h2 style="margin: 0; font-weight: 600; letter-spacing: -0.5px;">Tedora Limited</h2>
      </div>
      <div style="padding: 30px;">
        <h3 style="font-size: 20px; margin-bottom: 10px;">Hello ${name},</h3>
        <p style="font-size: 16px; line-height: 1.6; color: #444;">
           ${body}
        </p>

        <div style="text-align: center; margin: 40px 0;">
          <a href="${finalUrl}" style="background-color: #6366f1; color: #fff; padding: 16px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; display: inline-block; box-shadow: 0 4px 10px rgba(99, 102, 241, 0.3);">
            ${buttonText}
          </a>
        </div>
        
        <p style="font-size: 16px; font-weight: 600; margin: 0;">Lincoln Paul</p>
        <p style="font-size: 14px; color: #888; margin-top: 4px;">Chief Architect, Tedora Limited</p>
      </div>
      <div style="background-color: #fafafa; padding: 15px; text-align: center; border-top: 1px solid #eee;">
        <p style="font-size: 12px; color: #aaa; margin: 0;">&copy; ${currentYear} Tedora Limited. All rights reserved.</p>
      </div>
    </div>
  `;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    const body = await req.json();
    let { leadId, proposalId, email, name, isOutreach, type, hostUrl, forceResend } = body;

    // Default type resolution for backward compatibility
    if (!type) {
      type = isOutreach ? 'outreach' : 'proposal';
    }

    // If confirmation mode, we might need to fetch the lead/proposal details if not provided
    if (type === 'confirmation' && !email && proposalId && supabaseUrl && supabaseServiceKey) {
      const resp = await fetch(`${supabaseUrl}/rest/v1/tedora_proposals?id=eq.${proposalId}&select=*,tedora_leads(*)`, {
        method: 'GET',
        headers: {
          'apikey': supabaseServiceKey,
          'Authorization': `Bearer ${supabaseServiceKey}`,
        },
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.length > 0) {
          name = data[0].tedora_leads.client_name;
          email = data[0].tedora_leads.client_email;
          leadId = data[0].lead_id;
        }
      }
    }

    if (!email || !name || (!proposalId && type !== 'outreach')) {
      throw new Error("Missing required fields: email, name, and proposalId.");
    }

    // Idempotency check: Only for initial proposal send
    if (type === 'proposal' && supabaseUrl && supabaseServiceKey && leadId && !forceResend) {
      try {
        const checkResponse = await fetch(`${supabaseUrl}/rest/v1/tedora_leads?id=eq.${leadId}&select=proposal_sent,proposal_msg_id`, {
          method: 'GET',
          headers: {
            'apikey': supabaseServiceKey,
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'Content-Type': 'application/json',
          },
        });

        if (checkResponse.ok) {
          const existingLead = await checkResponse.json();
          if (existingLead && existingLead.length > 0 && existingLead[0].proposal_sent) {
            return new Response(JSON.stringify({
              success: true,
              id: existingLead[0].proposal_msg_id,
              sentAt: existingLead[0].proposal_sent_at,
              idempotent: true
            }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              status: 200,
            });
          }
        }
      } catch (checkErr) {
        log('WARN', 'Idempotency check failed', { error: checkErr.message });
      }
    }

    // Dynamic Host Resolution
    const baseHost = hostUrl || 'https://tedoraltd.com';
    const proposalUrl = `${baseHost}/proposal?id=${proposalId}`;
    
    const htmlContent = generateEmailHtml(name, proposalUrl, type);

    const subjectMap = {
      outreach: 'Official Outreach from Tedora Limited',
      proposal: 'Custom Project Proposal from Tedora Limited',
      confirmation: 'Confirmation: Proposal Received & Accepted',
      nudge: 'Following Up: Project Proposal Status'
    };

    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: 'Lincoln Paul <lincoln@tedoraltd.com>',
        to: [email],
        reply_to: 'lincoln@tedoraltd.com',
        subject: subjectMap[type] || 'Update from Tedora Limited',
        html: htmlContent,
      }),
    });

    if (!resendResponse.ok) {
      const errorData = await resendResponse.json();
      throw new Error(errorData.message || 'Resend API failed to process request');
    }

    const resendData = await resendResponse.json();
    const messageId = resendData.id;

    // Update status in DB
    if (supabaseUrl && supabaseServiceKey && leadId) {
       try {
         const now = new Date().toISOString();
         let patchData: any = { status: 'proposal_sent', proposal_sent_at: now, proposal_msg_id: messageId };
         
         if (type === 'outreach') {
           patchData = { status: 'negotiating', proposal_sent: false };
         } else if (type === 'confirmation') {
           patchData = { status: 'signed' };
         } else {
           patchData = { proposal_sent: true, status: 'proposal_sent' };
         }

         await fetch(`${supabaseUrl}/rest/v1/tedora_leads?id=eq.${leadId}`, {
            method: 'PATCH',
            headers: {
              'apikey': supabaseServiceKey,
              'Authorization': `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify(patchData)
         });
       } catch (dbErr) {
         log('ERROR', 'Failed to update lead status', { error: dbErr.message });
       }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      id: messageId,
      sentAt: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    log('ERROR', 'Function execution failed', { error: error.message });
    return new Response(JSON.stringify({ 
      error: error.message,
      hint: "Check environment variables and Resend domain verification."
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
