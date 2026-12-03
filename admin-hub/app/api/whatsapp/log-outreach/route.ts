import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendWhatsAppMessage } from '@/lib/connectors/whatsapp-send';
import { dataStore } from '@/lib/data-store';
import { finalizeDraftAndLearn } from '@/lib/email-learning';
import { buildWhatsAppUrl, normalizeWhatsAppPhone } from '@/lib/whatsapp-url';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const LogOutreachSchema = z.object({
  phone: z.string().trim().min(1).max(60),
  text: z.string().trim().min(1).max(4000),
  mode: z.enum(['wa_me', 'api']).default('wa_me'),
  draftId: z.number().int().positive().nullable().optional(),
  leadId: z.string().trim().max(200).nullable().optional(),
  email: z.string().trim().max(320).nullable().optional(),
  name: z.string().trim().max(200).nullable().optional(),
});

/**
 * POST /api/whatsapp/log-outreach
 * Records WhatsApp outreach in CRM history, finalizes edit-diff learning,
 * and optionally dispatches directly via WhatsApp Business Cloud API.
 */
export async function POST(request: Request) {
  const parsed = LogOutreachSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.flatten() }, { status: 400 });
  }

  const { phone, text, mode, draftId, leadId, email } = parsed.data;
  const normalizedPhone = normalizeWhatsAppPhone(phone);
  if (!normalizedPhone) {
    return NextResponse.json({ ok: false, error: 'Invalid WhatsApp phone number' }, { status: 400 });
  }

  const waUrl = buildWhatsAppUrl(phone, text);

  if (mode === 'api') {
    const sent = await sendWhatsAppMessage(`${normalizedPhone}@s.whatsapp.net`, text);
    if (!sent.ok) {
      return NextResponse.json({ ok: false, error: sent.error, waUrl }, { status: 502 });
    }
  }

  const [learning] = await Promise.all([
    typeof draftId === 'number'
      ? finalizeDraftAndLearn({
          draftId,
          finalSubject: 'WhatsApp outreach',
          finalBody: text,
        }).catch(() => null)
      : Promise.resolve(null),
    leadId
      ? dataStore()
          .leadOutreach.insert({
            id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            leadId,
            toEmail: email || `whatsapp:${normalizedPhone}`,
            subject: 'WhatsApp outreach',
            body: text,
            mode: 'whatsapp',
            createdAt: new Date().toISOString(),
          })
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    ok: true,
    waUrl,
    sentViaApi: mode === 'api',
    learning,
  });
}
