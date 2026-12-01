import { NextResponse } from 'next/server';
import { planLeadCsvMappingWithAI } from '@/lib/leads-ai-mapper';
import {
  applyLeadCsvMapping,
  buildHeuristicMappingPlan,
  MAX_CSV_BYTES,
  parseCsvRows,
} from '@/lib/leads-csv';
import { bulkInsertTedoraLeads } from '@/lib/tedora-leads';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/leads/import
 * Supports `mode: 'preview' | 'import'` (default 'import') and `useAi: boolean` (default true).
 * Accepts multipart form-data (`file`, `mode`, `useAi`, `skipDuplicates`) or JSON (`{ csv, mode, useAi, skipDuplicates }`).
 */
export async function POST(req: Request) {
  const contentType = req.headers.get('content-type') ?? '';
  let csvText = '';
  let skipDuplicates = true;
  let useAi = true;
  let mode: 'preview' | 'import' = 'import';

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
    const aiRaw = form.get('useAi');
    if (typeof aiRaw === 'string' && aiRaw.toLowerCase() === 'false') {
      useAi = false;
    }
    if (form.get('mode') === 'preview') mode = 'preview';
  } else {
    const body = (await req.json().catch(() => null)) as
      | { csv?: unknown; skipDuplicates?: unknown; useAi?: unknown; mode?: unknown }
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
    if (body.useAi === false) useAi = false;
    if (body.mode === 'preview') mode = 'preview';
  }

  if (!csvText.trim()) {
    return NextResponse.json({ error: 'CSV file is empty.' }, { status: 400 });
  }

  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return NextResponse.json({ error: 'CSV file is empty.' }, { status: 400 });
  }

  const headers = rows[0].map((h) => h.trim()).filter(Boolean);
  const sampleRows = rows.slice(1, 6);
  const plan = useAi
    ? await planLeadCsvMappingWithAI(headers, sampleRows)
    : buildHeuristicMappingPlan(headers, sampleRows);
  const parsed = applyLeadCsvMapping(rows, plan);

  if (parsed.headerOnly) {
    const msg = `This CSV file contains column headers (${headers.slice(0, 6).join(', ')}${
      headers.length > 6 ? ', ...' : ''
    }) but 0 lead rows. Export a CSV with at least one lead row and try again.`;

    if (mode === 'preview') {
      return NextResponse.json({
        ok: true,
        headerOnly: true,
        message: msg,
        mapping: plan,
        totalRows: 0,
        validCount: 0,
        duplicateEmailsInFile: 0,
        skippedInvalid: 0,
        preview: [],
        errors: [],
        detectedColumns: parsed.detectedColumns,
      });
    }

    return NextResponse.json(
      {
        error: msg,
        headerOnly: true,
        detectedColumns: parsed.detectedColumns,
        mapping: plan,
      },
      { status: 400 },
    );
  }

  if (mode === 'preview') {
    return NextResponse.json({
      ok: true,
      headerOnly: false,
      mapping: plan,
      totalRows: parsed.totalRows,
      validCount: parsed.leads.length,
      duplicateEmailsInFile: parsed.duplicateEmailsInFile,
      skippedInvalid: parsed.skipped.length,
      preview: parsed.leads.slice(0, 8),
      errors: parsed.skipped.slice(0, 20),
      detectedColumns: parsed.detectedColumns,
    });
  }

  if (parsed.leads.length === 0) {
    return NextResponse.json(
      {
        error: 'No valid leads found in CSV. Ensure each row includes an email, name, company, or phone.',
        skipped: parsed.skipped.slice(0, 20),
        detectedColumns: parsed.detectedColumns,
        mapping: plan,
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
    mapping: plan,
  });
}
