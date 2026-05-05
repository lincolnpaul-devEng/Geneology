import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const WEIGHTS = {
  demoRequested: 30,
  budgetOver5k: 20,
  executiveRole: 15,
  genericEmail: -10,
  zeroActivity14Days: -20
};

function checkStaticSignals(lead: any, logs: any[]) {
  let score = 50;
  const factors: string[] = [];

  if ((lead.goals || '').toLowerCase().includes('demo') || (lead.problem_statement || '').toLowerCase().includes('demo')) {
    score += WEIGHTS.demoRequested;
    factors.push('Requested a demo (+30)');
  }

  const budget = lead.budget_range || '';
  if (budget.includes('10k') || budget.includes('20k') || budget.includes('50k') || budget.includes('100k')) {
    score += WEIGHTS.budgetOver5k;
    factors.push('Budget exceeds minimum threshold (+20)');
  }

  if ((lead.company_name || '').toLowerCase().includes('founder') || (lead.company_name || '').toLowerCase().includes('cto')) {
    score += WEIGHTS.executiveRole;
    factors.push('Executive/Decision-maker role identified (+15)');
  }

  if (lead.client_email) {
    const emailDomain = lead.client_email.split('@')[1];
    if (['gmail.com', 'yahoo.com', 'hotmail.com'].includes(emailDomain)) {
      score += WEIGHTS.genericEmail;
      factors.push('Generic email provider (-10)');
    }
  }

  const ageDays = lead.updated_at ? (new Date().getTime() - new Date(lead.updated_at).getTime()) / (1000 * 60 * 60 * 24) : 0;
  if (ageDays > 14 && logs.length === 0) {
    score += WEIGHTS.zeroActivity14Days;
    factors.push('Stagnant activity for >14 days (-20)');
  }

  return { baseScore: score, baseFactors: factors };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    const { action, leadId, manual_score_override } = await req.json()

    // FEEDBACK LOOP OVERRIDE
    if (action === 'feedback') {
      let priorityLabel = 'Cold';
      if (manual_score_override >= 80) priorityLabel = 'Hot';
      else if (manual_score_override >= 60) priorityLabel = 'Warm';

      const { data, error } = await supabaseClient.from('lead_intelligence').upsert({
        lead_id: leadId,
        manual_score_override: manual_score_override,
        ai_score: manual_score_override,
        priority_label: priorityLabel,
        last_analyzed_at: new Date().toISOString()
      }, { onConflict: 'lead_id' }).select()

      if (error) throw error;
      return new Response(JSON.stringify({ success: true, data }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // AI SCORING
    if (action === 'score') {
      const { data: lead, error: leadError } = await supabaseClient.from('tedora_leads').select('*').eq('id', leadId).single()
      if (leadError) throw leadError;

      const { data: intelRecord } = await supabaseClient.from('lead_intelligence').select('*').eq('lead_id', leadId).single()
      const logs = intelRecord?.behavioral_logs || []

      const { baseScore, baseFactors } = checkStaticSignals(lead, logs)

      let llmScoreMod = 0
      let llmFactors: string[] = []
      
      const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
      
      if (OPENROUTER_API_KEY) {
        const prompt = `Analyze this inbound SaaS lead's intent. 
          Goals: "${lead.goals}"
          Problem: "${lead.problem_statement}"
          Timeline: "${lead.timeline}"
          
          Evaluate urgency, complexity, and seriousness.
          Respond ONLY in JSON format: {"score_modifier": <integer between -20 and 20>, "top_factors": ["<reason 1>", "<reason 2>"]}`

        const aiResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'meta-llama/llama-3-8b-instruct:free',
            messages: [{ role: 'user', content: prompt }]
          })
        })

        const aiData = await aiResponse.json()
        if (aiData.choices && aiData.choices[0]) {
          try {
            const match = aiData.choices[0].message.content.match(/\{[\s\S]*\}/);
            if (match) {
              const aiJson = JSON.parse(match[0]);
              llmScoreMod = aiJson.score_modifier || 0;
              llmFactors = aiJson.top_factors || [];
            }
          } catch (e) {
            console.warn('AI Parsing failed, falling back to static rules.');
          }
        }
      }

      const manualOverride = intelRecord?.manual_score_override;
      const calculatedScore = Math.max(0, Math.min(100, baseScore + llmScoreMod));
      const finalScore = manualOverride !== null && manualOverride !== undefined ? manualOverride : calculatedScore;
      
      const combinedFactors = [...baseFactors, ...llmFactors];
      let priorityLabel = 'Cold';
      if (finalScore >= 80) priorityLabel = 'Hot';
      else if (finalScore >= 60) priorityLabel = 'Warm';

      const { data: newIntel, error: intelError } = await supabaseClient.from('lead_intelligence').upsert({
        lead_id: leadId,
        ai_score: finalScore,
        priority_label: priorityLabel,
        top_contributing_factors: combinedFactors,
        last_analyzed_at: new Date().toISOString()
      }, { onConflict: 'lead_id' }).select()

      if (intelError) throw intelError;
      return new Response(JSON.stringify({ success: true, score: finalScore, priority: priorityLabel, factors: combinedFactors }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    throw new Error('Invalid action specified');

  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
