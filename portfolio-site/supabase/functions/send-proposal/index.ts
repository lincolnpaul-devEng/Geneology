import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      throw new Error("Missing RESEND_API_KEY environment variable. Have you set it using `supabase secrets set`?");
    }

    const { leadId, proposalId, email, name } = await req.json();

    if (!email || !name || !proposalId) {
      throw new Error("Missing required fields: email, name, or proposalId.");
    }

    const proposalUrl = `https://tedoraltd.com/proposal?id=${proposalId}`;

    // Build the proposal HTML content
    const htmlContent = `
      <div style="font-family: 'Inter', sans-serif; color: #111; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
        <div style="background-color: #050505; color: #fff; padding: 20px; text-align: center;">
          <h2 style="margin: 0; font-weight: 600; letter-spacing: -0.5px;">Tedora Limited</h2>
        </div>
        <div style="padding: 30px;">
          <h3 style="font-size: 20px; margin-bottom: 10px;">Hello ${name},</h3>
          <p style="font-size: 16px; line-height: 1.6; color: #444;">
             Thank you for reaching out to Tedora Limited! We have carefully reviewed your request, and I have personally drafted a comprehensive proposal summarizing our understanding of your project requirements and the path forward.
          </p>
          
          <div style="text-align: center; margin: 40px 0;">
            <a href="${proposalUrl}" style="background-color: #6366f1; color: #fff; padding: 16px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; display: inline-block; box-shadow: 0 4px 10px rgba(99, 102, 241, 0.3);">
              Sign & Authorize Proposal
            </a>
            <p style="font-size: 12px; color: #888; margin-top: 15px;">Unique ID activated. Link valid for 14 days.</p>
          </div>

          <p style="font-size: 16px; line-height: 1.6; color: #444;">
             Once you have reviewed the details and provided your digital authorization via our secure canvas, our team will be notified to begin the discovery phase immediately.
          </p>
          <br>
          <p style="font-size: 16px; font-weight: 600; margin: 0;">Lincoln Paul</p>
          <p style="font-size: 14px; color: #888; margin-top: 4px;">Chief Architect, Tedora Limited</p>
        </div>
        <div style="background-color: #fafafa; padding: 15px; text-align: center; border-top: 1px solid #eee;">
          <p style="font-size: 12px; color: #aaa; margin: 0;">&copy; ${new Date().getFullYear()} Tedora Limited. All rights reserved.</p>
        </div>
      </div>
    `;

    // Send the email using Resend via the global fetch API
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
        subject: 'Custom Project Proposal from Tedora Limited',
        html: htmlContent,
      }),
    });

    if (!resendResponse.ok) {
      const errorData = await resendResponse.json();
      console.error('[Resend Error]', errorData);
      throw new Error(errorData.message || 'Resend API failed to process request');
    }

    const data = await resendResponse.json();
    const messageId = data.id;

    // Mark lead as proposal sent via Supabase API (Using postgres)
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (supabaseUrl && supabaseServiceKey && leadId) {
       try {
         const now = new Date().toISOString();
         await fetch(`${supabaseUrl}/rest/v1/tedora_leads?id=eq.${leadId}`, {
            method: 'PATCH',
            headers: {
              'apikey': supabaseServiceKey,
              'Authorization': `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
              proposal_sent: true,
              status: 'proposal_sent',
              proposal_sent_at: now,
              proposal_msg_id: messageId
            })
         });
       } catch (dbErr) {
         console.warn('[DB Error] Failed to update lead status:', dbErr.message);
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
    console.error('[Function Catch]', error.message);
    return new Response(JSON.stringify({ 
      error: error.message,
      hint: "Check environment variables and Resend domain verification."
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
