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

    const { leadId, email, name } = await req.json();

    if (!email || !name) {
      throw new Error("Missing required fields: email or name.");
    }

    // Build the proposal HTML content
    const htmlContent = `
      <div style="font-family: 'Inter', sans-serif; color: #111; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
        <div style="background-color: #050505; color: #fff; padding: 20px; text-align: center;">
          <h2 style="margin: 0; font-weight: 600; letter-spacing: -0.5px;">Tedora Limited</h2>
        </div>
        <div style="padding: 30px;">
          <h3 style="font-size: 20px; margin-bottom: 10px;">Hello ${name},</h3>
          <p style="font-size: 16px; line-height: 1.6; color: #444;">
             Thank you for reaching out to Tedora Limited! We have carefully reviewed your request, and I have personally attached a high-level technical road map and proposal summarizing our understanding of your project requirements and the path forward.
          </p>
          <div style="background-color: #f7f9fc; padding: 15px; border-radius: 6px; margin: 25px 0;">
            <p style="margin: 0; font-size: 15px; color: #333; font-weight: 500;">
              Next Steps: <br>
              <span style="font-weight: 400; color: #555;">Please review the attached documents and let us know your availability for a brief alignment call.</span>
            </p>
          </div>
          <p style="font-size: 16px; line-height: 1.6; color: #444;">
             If you have any immediate questions, feel free to reply directly to this email. We are thrilled at the prospect of working together.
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
        subject: 'Project Proposal & Technical Roadmap from Tedora Limited',
        html: htmlContent,
      }),
    });

    if (!resendResponse.ok) {
      const errorText = await resendResponse.text();
      throw new Error(`Resend API Error: ${resendResponse.status} ${errorText}`);
    }

    const data = await resendResponse.json();

    // Mark lead as proposal sent via Supabase API (Using postgres)
    // Wait, since we are inside a function we could either use anon key + RLS or bypass it with SERVICE_ROLE key to update the lead.
    // To ensure reliability we just return success and the frontend can update the row, OR we can instantiate Supabase here and do it.
    // Let's do it in the Edge Function directly using the Supabase environment keys.
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (supabaseUrl && supabaseServiceKey && leadId) {
       // Manual fetch since we aren't importing the supabase-js library to keep it fast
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
            status: 'reviewed'
          })
       });
    }

    return new Response(JSON.stringify({ success: true, id: data.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
