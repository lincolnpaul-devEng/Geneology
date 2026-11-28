import { NextResponse } from 'next/server';
import fs from 'node:fs';
import { getEphemeralMedia } from '@/lib/creative-engine/ephemeral-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  _request: Request,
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

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      'Content-Type': media.mimeType,
      'Content-Disposition': `attachment; filename="${media.filename}"`,
      'Content-Length': String(fileBuffer.length),
      'Cache-Control': 'private, no-cache, no-store, must-revalidate',
      'X-Expires-In-Seconds': String(media.remainingSec),
    },
  });
}
