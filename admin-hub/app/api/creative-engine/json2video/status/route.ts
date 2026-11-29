import { NextResponse } from 'next/server';
import { Json2VideoClient } from '@/lib/creative-engine/json2video';
import { failRun, finishRun } from '@/lib/creative-engine/runs';
import { mutateCampaign, readRuns } from '@/lib/creative-engine/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Stateless JSON2Video render status by project id. The Motion console polls
 * this directly, so render progress and delivery never depend on a run file
 * that a serverless instance may not share. `?download=1` streams the
 * finished MP4 back as an attachment (same-origin, so the browser saves it).
 *
 * When a video finishes or errors, matching active runs in the store are
 * immediately reconciled so server state never lags behind the client.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const project = url.searchParams.get('project')?.trim();
  if (!project) return NextResponse.json({ ok: false, error: 'project is required' }, { status: 400 });

  if (project.startsWith('dry-')) {
    return NextResponse.json({ ok: true, status: 'success', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', thumbnail: null });
  }

  let client: Json2VideoClient;
  try {
    client = new Json2VideoClient();
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'JSON2Video not configured' }, { status: 503 });
  }

  try {
    const st = await client.getMovieStatus(project);

    // Sync matching store runs immediately upon state transition
    try {
      const activeRuns = readRuns().filter((r) => r.arcads?.id === project && !r.finishedAt);
      for (const run of activeRuns) {
        if (st.status === 'success' && st.url) {
          finishRun(run.id, {
            outputRef: st.url,
            arcads: {
              ...run.arcads!,
              sourceUrl: st.url,
              thumbnailUrl: st.thumbnail_url ?? null,
              lastPolledAt: new Date().toISOString(),
              lastStatus: 'generated',
            },
          });
          if (run.campaignId) {
            mutateCampaign(run.campaignId, (c) => ({
              ...c,
              assets: [
                ...c.assets.filter((a) => a.id !== `j2v-${project}`),
                {
                  id: `j2v-${project}`,
                  generationId: c.generations.find((g) => g.runIds.includes(run.id))?.id ?? 'gen-j2v',
                  kind: 'video',
                  path: st.url!,
                  thumbnailPath: st.thumbnail_url ?? null,
                  sourceUrl: st.url ?? null,
                  model: run.arcads?.model ?? 'json2video-motion-v2',
                  creditsCharged: 0,
                  durationSec: null,
                  at: new Date().toISOString(),
                },
              ],
            }));
          }
        } else if (st.status === 'error') {
          failRun(run.id, st.message || 'JSON2Video rendering failed');
        }
      }
    } catch {}

    const wantsFile = url.searchParams.get('download') === '1';
    if (!wantsFile) {
      return NextResponse.json({ ok: true, status: st.status, url: st.url ?? null, thumbnail: st.thumbnail_url ?? null, message: st.message ?? null });
    }
    if (st.status !== 'success' || !st.url) {
      return NextResponse.json({ ok: false, error: `Video is not ready (status: ${st.status})` }, { status: 409 });
    }
    const upstream = await fetch(st.url);
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ ok: false, error: `Could not fetch rendered video (HTTP ${upstream.status})` }, { status: 502 });
    }
    const headers: Record<string, string> = {
      'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
      'Content-Disposition': `attachment; filename="motion-video-${project}.mp4"`,
      'Cache-Control': 'private, max-age=3600',
    };
    const len = upstream.headers.get('content-length');
    if (len) headers['Content-Length'] = len;
    return new NextResponse(upstream.body, { status: 200, headers });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'status check failed' }, { status: 502 });
  }
}
