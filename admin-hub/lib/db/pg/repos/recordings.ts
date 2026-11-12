import type { Sql } from 'postgres';
import {
  CallRecordingSchema,
  CallRecordingSourceSchema,
  type CallRecording,
  type CallRecordingInput,
} from '@/lib/schemas';

/**
 * Async Postgres port of lib/db-ext/recordings.ts — call recordings.
 * Plaud pushes through POST /api/plaud/ingest, Fathom is pulled
 * (lib/connectors/fathom.ts). One row per (source, external id), so a
 * replayed push or a re-pull updates in place instead of duplicating.
 */

type Row = Record<string, unknown>;

const toRecording = (r: Row): CallRecording =>
  CallRecordingSchema.parse({
    id: r.id, source: r.source, externalId: r.external_id, title: r.title, startedAt: r.started_at,
    durationS: r.duration_s, participants: JSON.parse(String(r.participants_json || '[]')), summary: r.summary,
    transcriptUrl: r.transcript_url,
  });

/** Stable id: one recording per source and external id. */
export const recordingId = (source: string, externalId: string) => `${source}:${externalId}`;

export function recordingsPgRepos(sql: Sql) {
  const callRecordings = {
    async upsert(input: Omit<CallRecordingInput, 'id'> & { id?: string }): Promise<CallRecording> {
      const r = CallRecordingSchema.parse({ ...input, id: input.id ?? recordingId(input.source, input.externalId) });
      await sql`
        INSERT INTO call_recordings (id, source, external_id, title, started_at, duration_s, participants_json, summary, transcript_url)
        VALUES (${r.id}, ${r.source}, ${r.externalId}, ${r.title}, ${r.startedAt}, ${r.durationS}, ${JSON.stringify(r.participants)}, ${r.summary}, ${r.transcriptUrl})
        ON CONFLICT (source, external_id) DO UPDATE SET
          id = EXCLUDED.id, title = EXCLUDED.title, started_at = EXCLUDED.started_at, duration_s = EXCLUDED.duration_s,
          participants_json = EXCLUDED.participants_json, summary = EXCLUDED.summary,
          transcript_url = EXCLUDED.transcript_url
      `;
      return r;
    },
    /** Newest first, optionally one source. */
    async recent(limit = 100, source?: CallRecording['source']): Promise<CallRecording[]> {
      if (source) CallRecordingSourceSchema.parse(source);
      const rows = source
        ? ((await sql`SELECT id, source, external_id, title, started_at, duration_s, participants_json, summary, transcript_url FROM call_recordings WHERE source = ${source} ORDER BY started_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[])
        : ((await sql`SELECT id, source, external_id, title, started_at, duration_s, participants_json, summary, transcript_url FROM call_recordings ORDER BY started_at DESC, ctid DESC LIMIT ${limit}`) as unknown as Row[]);
      return rows.map(toRecording);
    },
    async count(source?: CallRecording['source']): Promise<number> {
      const rows = source
        ? ((await sql`SELECT COUNT(*) AS n FROM call_recordings WHERE source = ${source}`) as unknown as Row[])
        : ((await sql`SELECT COUNT(*) AS n FROM call_recordings`) as unknown as Row[]);
      return Number((rows[0] as { n: number }).n);
    },
  };

  return { callRecordings };
}
