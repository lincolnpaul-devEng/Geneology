import { dataStore } from '@/lib/data-store';
import { resolveRange } from '@/lib/tasks-metrics';

export const dynamic = 'force-dynamic';

const cell = (v: string | null): string => {
  const s = v ?? '';
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV of the tasks in the selected window — the reference's Export button. */
export async function GET(request: Request) {
  const range = resolveRange(new URL(request.url).searchParams.get('range'));
  const store = dataStore();
  const [names, tasks] = await Promise.all([store.agents.all(), store.agentTasks.all()]);
  const agentNames = new Map(names.map((a) => [a.id, a.name]));
  const from = Date.now() - range.days * 86_400_000;

  const rows = tasks
    .filter((t) => new Date(t.createdAt).getTime() >= from)
    .map((t) =>
      [
        t.id, t.title, t.status, t.priority, t.ownerKind,
        t.agentId ? agentNames.get(t.agentId) ?? t.agentId : 'You',
        t.horizon, t.dueAt, t.createdAt, t.updatedAt, t.detail,
      ]
        .map((v) => cell(v == null ? '' : String(v)))
        .join(','),
    );

  const header = 'id,title,status,priority,owner,assignee,horizon,due_at,created_at,updated_at,detail';
  return new Response([header, ...rows].join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tasks-${range.id}.csv"`,
    },
  });
}
