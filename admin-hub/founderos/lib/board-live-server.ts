import { deliverableDecisions } from '@/founderos/lib/decisions';
import { paperclipAgents, paperclipIssues, paperclipRuns } from '@/founderos/lib/connectors/paperclip';
import type { BoardLivePayload } from './board-live';

/**
 * One fetch of every live board source, aggregated. `/api/board/live` answers
 * from this and the SSE `board` topic snapshots it, so the strip's poll and
 * the stream never disagree. Server-side only.
 */
export async function buildBoardLivePayload(): Promise<BoardLivePayload> {
  const [agents, issues, runs] = await Promise.all([
    paperclipAgents(),
    // Must match the depth /agents renders with: this route overwrites that
    // payload every few seconds, so a shallower cap here would quietly undo it.
    // At 40 the board's finished issues filled the whole response and the lanes
    // collapsed to DONE alone while two tasks were genuinely open.
    paperclipIssues(250),
    paperclipRuns(120),
  ]);
  // The operator's approve / dismiss calls on board tasks, from the same store the
  // deliverables queue writes to, so the poll never loses one
  const decisions = deliverableDecisions.all();
  return {
    connected: agents.length > 0,
    agents,
    issues,
    runs,
    checkedAt: new Date().toISOString(),
    decisions,
  };
}
