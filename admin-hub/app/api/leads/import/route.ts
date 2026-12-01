import { NextResponse } from 'next/server';
import { MAX_CSV_BYTES, parseLeadsCsv } from '@/lib/leads-csv';
import { bulkInsertTedoraLeads } from '@/lib/tedora-leads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/leads/import
 * Upload a CSV list of leads (multipart form-data `file` or JSON `{ csv }`)
 * and persist validated rows into public.tedora_leads.
 */
export async function POST(req: Request) {
  const contentType = req.headers.get('content-type') ?? '';
  let csvText = '';
  let skipDuplicates = true;

  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ error: 'Invalid multipart upload.' }, { status: 400 });
    }
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'CSV file is required.' }, { status: 400 });
    }
    if (file.size > MAX_CSV_BYTES) {
      return NextResponse.json(
        { error: `CSV file exceeds the ${Math.round(MAX_CSV_BYTES / (1024 * 1024))} MB limit.` },
        { status: 413 },
      );
    }
    csvText = await file.text();
    const skipRaw = form.get('skipDuplicates');
    if (typeof skipRaw === 'string' && skipRaw.toLowerCase() === 'false') {
      skipDuplicates = false;
    }
  } else {
    const body = (await req.json().catch(() => null)) as
      | { csv?: unknown; skipDuplicates?: unknown }
      | null;
    if (!body || typeof body.csv !== 'string') {
      return NextResponse.json({ error: 'CSV content is required.' }, { status: 400 });
    }
    if (Buffer.byteLength(body.csv, 'utf8') > MAX_CSV_BYTES) {
      return NextResponse.json(
        { error: `CSV content exceeds the ${Math.round(MAX_CSV_BYTES / (1024 * 1024))} MB limit.` },
        { status: 413 },
      );
    }
    csvText = body.csv;
    if (body.skipDuplicates === false) skipDuplicates = false;
  }

  if (!csvText.trim()) {
    return NextResponse.json({ error: 'CSV file is empty.' }, { status: 400 });
  }

  const parsed = parseLeadsCsv(csvText);
  if (parsed.leads.length === 0) {
    return NextResponse.json(
      {
        error: 'No valid leads found in CSV. Ensure an email column is present.',
        skipped: parsed.skipped.slice(0, 20),
        detectedColumns: parsed.detectedColumns,
      },
      { status: 400 },
    );
  }

  const result = await bulkInsertTedoraLeads(parsed.leads, { skipDuplicates });
  if (result.inserted.length === 0 && result.skippedExisting === 0 && result.failed > 0) {
    return NextResponse.json(
      { error: 'Failed to persist leads to database.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    importedCount: result.inserted.length,
    skippedExisting: result.skippedExisting,
    skippedInvalid: parsed.skipped.length,
    duplicateEmailsInFile: parsed.duplicateEmailsInFile,
    failed: result.failed,
    leads: result.inserted,
    errors: parsed.skipped.slice(0, 20),
  });
}
