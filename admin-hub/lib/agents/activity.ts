/**
 * Live agent activity feed. Unions the three things agents actually do — runs,
 * chat replies (assistant + tool turns), and broadcast replies — into one
 * newest-first stream for the /agents page. Read-only; pure projection over the
 * existing repos.
 */
import { ActivityEventSchema, type ActivityEvent } from '@/lib/schemas';
import type { DataStore } from '@/lib/data-store';

export async function recentActivity(db: DataStore, limit = 50): Promise<ActivityEvent[]> {
  const [runs, messages, broadcastRows] = await Promise.all([
    db.agentRuns.recent(limit),
    db.agentMessages.recent(limit),
    db.broadcasts.recent(limit),
  ]);
  const events: ActivityEvent[] = [];

  for (const run of runs) {
    events.push({ kind: 'run', agentId: run.agentId, at: run.startedAt, summary: run.summary, ok: run.ok });
  }

  for (const msg of messages) {
    if (msg.role === 'user') continue; // the feed is what the agent did, not what you asked
    const summary =
      msg.role === 'tool'
        ? `tool · ${msg.toolCalls.map((c) => c.name).join(', ')}`
        : msg.content;
    events.push({ kind: 'message', agentId: msg.agentId, at: msg.createdAt, summary: summary.slice(0, 200) });
  }

  for (const b of broadcastRows) {
    for (const reply of b.replies) {
      events.push({ kind: 'broadcast', agentId: reply.agentId, at: reply.finishedAt, summary: reply.reply.slice(0, 200), ok: reply.ok });
    }
  }

  return events
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, limit)
    .map((e) => ActivityEventSchema.parse(e));
}
