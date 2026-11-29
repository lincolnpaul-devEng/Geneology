import { NextResponse } from 'next/server';
import fs from 'node:fs';
import { getEphemeralMedia } from '@/lib/creative-engine/ephemeral-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: Request,
  { params }: { params: { assetId: string } }
) {
  const assetId = params.assetId;
  if (!assetId) {
    return NextResponse.json({ ok: false, error: 'assetId is required' }, { status: 400 });
  }

  const media = getEphemeralMedia(assetId);
  if (!media || !fs.existsSync(media.filePath)) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Media not found or has expired. Files are retained for exactly 1 hour for privacy.',
      },
      { status: 410 }
    );
  }

  const fileBuffer = fs.readFileSync(media.filePath);
  const url = new URL(request.url);
  const isDownload = url.searchParams.get('download') === '1' || url.searchParams.get('download') === 'true';

  return new NextResponse(new Uint8Array(fileBuffer), {
    status: 200,
    headers: {
      'Content-Type': media.mimeType,
      'Content-Disposition': isDownload
        ? `attachment; filename="${media.filename}"`
        : `inline; filename="${media.filename}"`,
      'Content-Length': String(fileBuffer.length),
      'Cache-Control': 'public, max-age=3600',
      'X-Expires-In-Seconds': String(media.remainingSec),
    },
  });
}
