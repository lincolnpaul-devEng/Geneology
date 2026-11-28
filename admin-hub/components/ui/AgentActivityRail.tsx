'use client';

import * as React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Search,
  Terminal,
  Globe,
  ExternalLink,
  Brain,
  FileText,
  FileDiff as FileDiffIcon,
  FilePen,
  FilePlus2,
  FolderSearch,
  ListChecks,
  Copy,
  CheckCheck,
  Bot,
  Plug,
  Wrench,
  Mail,
  Calendar,
  FolderPlus,
  UserCheck,
  UserPlus,
  Sparkles,
  Megaphone,
  AlertCircle,
} from 'lucide-react';

/* ═══════════════ Activity Rail Constants ═══════════════ */
const TOOL_GROUP_HEADER_HEIGHT = 26;
const TOOL_TREE_ROW_HEIGHT = 32;
const CHIPS_TOP_PAD = 2;
const ACTIVITY_TRUNK_X = 12.5;
const ACTIVITY_BEND_RADIUS = 6;
const ACTIVITY_BRANCH_END_X = 28;
const ACTIVITY_ICON_LEFT = 32;
const ACTIVITY_ICON_SIZE = 16;
const ACTIVITY_GUTTER_WIDTH = 48;
const ACTIVITY_TEXT_GAP = 8;
const OUTPUT_LINE_HEIGHT = 18;
const OUTPUT_DETAIL_MAX_LINES = 24;
const DIFF_DETAIL_MAX_LINES = 600;
const FOLD_CLS = 'duration-[140ms] ease-[cubic-bezier(0.23,1,0.32,1)]';

function singleLine(text: string): string {
  return text.split(/\s+/).filter(Boolean).join(' ');
}
function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
function basename(path: string): string {
  return path.split(/[/\\]/).filter(Boolean).pop() ?? path;
}

export type TraceNodeType = 'reasoning' | 'step' | 'search' | 'tool' | 'terminal' | 'diffs' | (string & {});
export type DetailLine = { text: string; tone?: 'add' | 'del' | 'ctx' | 'muted' | 'error' };

export interface ToolDefinition<TArgs = any, TResult = any> {
  name: string;
  label?: string | ((args: TArgs) => string);
  icon?: any;
  iconClassName?: string;
  formatChip?: (args: TArgs, result?: TResult) => string;
  monoChip?: boolean;
}

export type TraceNode<TArgs = any, TResult = any> = {
  id?: string;
  type: TraceNodeType;
  toolName?: string;
  sentences?: string[];
  durationSeconds?: number;
  primary?: string;
  secondary?: string;
  mono?: boolean;
  icon?: any;
  iconClassName?: string;
  status?: 'pending' | 'running' | 'completed' | 'failed';
  args?: TArgs;
  result?: TResult;
  command?: string;
  output?: string;
  exitCode?: number;
  durationMs?: number;
  add?: number;
  del?: number;
  diffRows?: DiffRow[];
  diffFile?: string;
  codeSnippet?: string;
  code?: string;
  lineStart?: number;
  lineEnd?: number;
  lang?: string;
  details?: DetailLine[];
  sources?: { name: string; url?: string }[];
  renderContent?: () => React.ReactNode;
};

export type DiffRow = {
  old?: number | null;
  cur?: number | null;
  type: 'add' | 'del' | 'ctx' | 'hunk';
  text: string;
};

export const DASHBOARD_TOOL_REGISTRY: Record<string, ToolDefinition> = {
  send_email: { name: 'send_email', label: 'Send Email', icon: Mail },
  schedule_task: { name: 'schedule_task', label: 'Schedule Task', icon: Calendar },
  update_task_status: { name: 'update_task_status', label: 'Update Task', icon: CheckCheck },
  create_project: { name: 'create_project', label: 'Create Project', icon: FolderPlus },
  update_client_status: { name: 'update_client_status', label: 'Update Client', icon: UserCheck },
  create_prospect: { name: 'create_prospect', label: 'Add Prospect', icon: UserPlus },
  search_ad_inspiration: { name: 'search_ad_inspiration', label: 'Ad Scout', icon: Sparkles },
  create_ad_campaign: { name: 'create_ad_campaign', label: 'Create Ad', icon: Megaphone },
  exec: { name: 'exec', label: 'Run', icon: Terminal },
  execute_command: { name: 'execute_command', label: 'Run', icon: Terminal },
  read: { name: 'read', label: 'Read', icon: FileText },
  read_file: { name: 'read_file', label: 'Read', icon: FileText },
  write: { name: 'write', label: 'Write', icon: FilePlus2 },
  write_file: { name: 'write_file', label: 'Write', icon: FilePlus2 },
  edit: { name: 'edit', label: 'Edit', icon: FilePen },
  edit_file: { name: 'edit_file', label: 'Edit', icon: FilePen },
  patch: { name: 'patch', label: 'Patch', icon: FileDiffIcon },
  search: { name: 'search', label: 'Search', icon: Search },
  search_web: { name: 'search_web', label: 'Search', icon: Search },
  glob: { name: 'glob', label: 'Glob', icon: FolderSearch },
  fetch: { name: 'fetch', label: 'Fetch', icon: Globe },
  web: { name: 'web', label: 'Web', icon: Globe },
  todo: { name: 'todo', label: 'Todo', icon: ListChecks },
  mcp: { name: 'mcp', label: 'MCP', icon: Plug },
  agent: { name: 'agent', label: 'Agent', icon: Bot },
  task: { name: 'task', label: 'Agent', icon: Bot },
};

/** Convert any agent tool call into a TraceNode for the Activity Rail */
export function toolCallToTraceNode(toolCall: any): TraceNode {
  const name = toolCall.name || 'tool';
  const args = toolCall.args || {};
  const res = toolCall.result || {};
  const isError = res?.ok === false || Boolean(res?.error);
  const status: TraceNode['status'] = isError ? 'failed' : 'completed';

  let primary = name;
  let secondary: string | undefined;
  const details: DetailLine[] = [];

  const def = DASHBOARD_TOOL_REGISTRY[name];
  if (def?.label) {
    primary = typeof def.label === 'function' ? def.label(args) : def.label;
  }

  if (name === 'send_email') {
    secondary = args.to ? String(args.to) : args.subject ? String(args.subject) : undefined;
    if (args.subject) details.push({ text: `Subject: ${args.subject}`, tone: 'ctx' });
    if (args.to) details.push({ text: `To: ${args.to}`, tone: 'ctx' });
  } else if (name === 'schedule_task') {
    secondary = args.title ? String(args.title) : undefined;
    if (args.agentId) details.push({ text: `Assigned: @${args.agentId}`, tone: 'ctx' });
    if (args.priority) details.push({ text: `Priority: ${args.priority}`, tone: 'ctx' });
  } else if (name === 'update_task_status') {
    secondary = args.taskId ? `${args.taskId} → ${args.status}` : undefined;
  } else if (name === 'create_project') {
    secondary = args.name ? String(args.name) : undefined;
  } else if (name === 'update_client_status') {
    secondary = args.clientId ? `${args.clientId} → ${args.status}` : undefined;
  } else if (name === 'create_prospect') {
    secondary = args.company || args.name || undefined;
  } else if (name === 'search_ad_inspiration') {
    secondary = args.query ? `"${args.query}"` : undefined;
  } else if (args.path || args.file) {
    secondary = String(args.path || args.file);
  } else if (args.command) {
    secondary = String(args.command);
  }

  if (isError) {
    details.push({
      text: `Error: ${res.error || res.message || 'Action failed'}`,
      tone: 'error',
    });
  } else if (res && typeof res === 'object') {
    if (res.message) details.push({ text: `Result: ${res.message}`, tone: 'ctx' });
    if (res.taskId) details.push({ text: `Created Task ID: ${res.taskId}`, tone: 'add' });
    if (res.projectId) details.push({ text: `Created Project ID: ${res.projectId}`, tone: 'add' });
  }

  return {
    id: `tool-${Math.random().toString(36).slice(2, 9)}`,
    type: 'tool',
    toolName: name,
    primary,
    secondary,
    status,
    args,
    result: res,
    details: details.length > 0 ? details : undefined,
    output: typeof res === 'string' ? res : JSON.stringify(res, null, 2),
  };
}

function nodeToCall(node: TraceNode): any {
  if (node.type === 'reasoning') return { kind: 'thought', name: 'Thought process' };
  if (node.command || node.type === 'terminal' || node.type === 'command')
    return { kind: 'exec', command: node.command ?? node.primary ?? '' };
  const a = (typeof node.args === 'object' && node.args ? node.args : {}) as any;
  const path = a.path ?? a.file ?? (typeof node.secondary === 'string' ? node.secondary : undefined);
  const kind = node.toolName ?? 'tool';
  return { kind, name: node.toolName ?? node.primary ?? node.type, path, ...a };
}

function toolChipContent(call: any): [string, string] {
  if (!call) return ['Tool', ''];
  const def = DASHBOARD_TOOL_REGISTRY[call.kind];
  if (def?.label) {
    const lbl = typeof def.label === 'function' ? def.label(call) : def.label;
    return [lbl, singleLine(call.path || call.secondary || call.command || '')];
  }
  return ['Action', singleLine(call.name || '')];
}

function toolGroupSummary(tools: { call: any; is_error: boolean }[]): string {
  let actions = 0,
    failed = 0,
    emails = 0,
    tasks = 0,
    projects = 0;
  for (const { call, is_error } of tools) {
    if (is_error) failed++;
    actions++;
    if (call?.kind === 'send_email') emails++;
    if (call?.kind === 'schedule_task' || call?.kind === 'update_task_status') tasks++;
    if (call?.kind === 'create_project') projects++;
  }
  const parts: string[] = [];
  if (emails > 0) parts.push(`sent ${plural(emails, 'email', 'emails')}`);
  if (tasks > 0) parts.push(`scheduled ${plural(tasks, 'task', 'tasks')}`);
  if (projects > 0) parts.push(`created ${plural(projects, 'project', 'projects')}`);
  if (parts.length === 0 && actions > 0) parts.push(`ran ${plural(actions, 'action', 'actions')}`);
  if (failed > 0) parts.push(`${failed} failed`);
  return parts.join(' · ');
}

function railIcon(call: any, label: string) {
  const cls = 'size-4 shrink-0 text-muted-foreground';
  if (label === 'Thought process') return <Brain className={cls} aria-hidden="true" />;
  const def = DASHBOARD_TOOL_REGISTRY[call?.kind];
  if (def?.icon) {
    return React.createElement(def.icon, { className: cls, 'aria-hidden': true });
  }
  return <Wrench className={cls} aria-hidden="true" />;
}

function ActivityRail({
  hasPredecessor,
  continues,
  failed,
}: {
  hasPredecessor: boolean;
  continues: boolean;
  failed: boolean;
}) {
  const stroke = failed
    ? 'stroke-rose-500 dark:stroke-rose-600'
    : 'stroke-[var(--g-line,#374151)]';
  const branchY = TOOL_TREE_ROW_HEIGHT / 2;
  const bendY = branchY - ACTIVITY_BEND_RADIUS;
  return (
    <svg
      aria-hidden="true"
      width={ACTIVITY_BRANCH_END_X}
      height={TOOL_TREE_ROW_HEIGHT}
      className="pointer-events-none absolute inset-y-0 left-0 h-full flex-none overflow-visible"
    >
      <line
        x1={ACTIVITY_TRUNK_X}
        y1={hasPredecessor ? 0 : -10}
        x2={ACTIVITY_TRUNK_X}
        y2={bendY}
        strokeWidth={1}
        className={stroke}
      />
      <path
        d={`M${ACTIVITY_TRUNK_X} ${bendY} Q${ACTIVITY_TRUNK_X} ${branchY} ${ACTIVITY_TRUNK_X + ACTIVITY_BEND_RADIUS} ${branchY} H${ACTIVITY_BRANCH_END_X}`}
        fill="none"
        strokeWidth={1}
        className={stroke}
      />
      {continues && (
        <line
          x1={ACTIVITY_TRUNK_X}
          y1={bendY}
          x2={ACTIVITY_TRUNK_X}
          y2="100%"
          strokeWidth={1}
          className={stroke}
        />
      )}
    </svg>
  );
}

function ToolChipRow({
  first,
  last,
  failed,
  label,
  labelSuffix,
  icon,
  detail,
  commandPill,
  expandable,
  open,
  onToggle,
  body,
  index = 0,
}: {
  first: boolean;
  last: boolean;
  failed: boolean;
  label: string;
  labelSuffix?: React.ReactNode;
  icon: React.ReactNode;
  detail?: string;
  commandPill?: string;
  expandable?: boolean;
  open?: boolean;
  onToggle?: () => void;
  body?: React.ReactNode;
  index?: number;
}) {
  const failedCls = failed ? 'text-rose-500 font-medium' : 'text-muted-foreground';
  return (
    <div
      className="relative flex w-full flex-col"
      style={{
        animation: 'agent-row-in 250ms cubic-bezier(0.16,1,0.3,1) both',
        animationDelay: `${index * 40}ms`,
      }}
    >
      <ActivityRail hasPredecessor={!first} continues={!last || !!open} failed={failed} />
      <span
        className={`absolute z-[1] flex items-center justify-center ${failed ? 'text-rose-500' : ''}`}
        style={{
          left: ACTIVITY_ICON_LEFT,
          top: TOOL_TREE_ROW_HEIGHT / 2 - ACTIVITY_ICON_SIZE / 2,
          width: ACTIVITY_ICON_SIZE,
          height: ACTIVITY_ICON_SIZE,
        }}
      >
        {failed ? <AlertCircle className="size-4 text-rose-500 shrink-0" aria-hidden="true" /> : icon}
      </span>
      <div
        className="min-w-0 flex-1 flex flex-col"
        style={{ marginLeft: ACTIVITY_GUTTER_WIDTH + ACTIVITY_TEXT_GAP }}
      >
        <button
          type="button"
          disabled={!expandable && !onToggle}
          aria-expanded={expandable ? open : undefined}
          onClick={onToggle}
          className={`group/chip flex w-full items-center gap-2 text-left ${
            expandable || onToggle ? 'cursor-pointer active:scale-[0.995]' : 'cursor-default'
          }`}
          style={{ height: TOOL_TREE_ROW_HEIGHT }}
        >
          <span
            className={`flex h-[18px] shrink-0 items-center text-[12px] font-medium leading-[18px] tracking-tight transition-colors ${failedCls} ${
              (expandable || onToggle) && !failed ? 'group-hover/chip:text-foreground' : ''
            }`}
          >
            {label}
            {labelSuffix && <span className="ml-1.5">{labelSuffix}</span>}
          </span>
          {commandPill ? (
            <span className="inline-flex h-[20px] min-w-0 max-w-[60%] shrink items-center overflow-hidden rounded bg-[var(--g-card-2,#1e2024)] px-1.5 font-mono text-[11px] text-[var(--g-ink,#e5e7eb)] border border-[var(--g-line,#2d3036)]">
              <span className="truncate">{commandPill}</span>
            </span>
          ) : detail ? (
            <span className="min-w-0 max-w-[60%] shrink truncate text-[11.5px] leading-[18px] text-[var(--g-muted,#9ca3af)]">
              {detail}
            </span>
          ) : null}
          {expandable && (
            <span className="flex size-[18px] shrink-0 items-center justify-center text-muted-foreground/80 opacity-60 transition-opacity duration-150 group-hover/chip:opacity-100">
              {open ? (
                <ChevronDown className="size-3" aria-hidden="true" />
              ) : (
                <ChevronRight className="size-3" aria-hidden="true" />
              )}
            </span>
          )}
        </button>
      </div>
      {expandable && (
        <div
          className={`grid transition-[grid-template-rows,opacity] ${FOLD_CLS} ${
            open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div style={{ paddingLeft: ACTIVITY_GUTTER_WIDTH + ACTIVITY_TEXT_GAP }}>
              <div className="py-1">{body}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TracePillRow({
  node,
  toolRegistry = DASHBOARD_TOOL_REGISTRY,
  first,
  last,
  index,
}: {
  node: TraceNode;
  toolRegistry?: Record<string, ToolDefinition>;
  first: boolean;
  last: boolean;
  index: number;
}) {
  const [open, setOpen] = React.useState(node.status === 'failed');
  const def = node.toolName ? toolRegistry[node.toolName] : undefined;
  const call = nodeToCall(node);
  const [label, chipDetail] = toolChipContent(call);
  const failed = node.status === 'failed';
  const detailText = node.secondary || chipDetail;
  const hasBody = Boolean(node.details?.length || node.output || node.args);

  const icon =
    node.icon && React.isValidElement(node.icon)
      ? node.icon
      : def?.icon
        ? React.createElement(def.icon, { className: 'size-4 shrink-0 text-muted-foreground', 'aria-hidden': true })
        : railIcon(call, label);

  return (
    <ToolChipRow
      first={first}
      last={last}
      failed={failed}
      index={index}
      label={node.primary || label}
      icon={icon}
      detail={detailText}
      commandPill={call.kind === 'exec' ? node.command : undefined}
      expandable={hasBody}
      open={open}
      onToggle={hasBody ? () => setOpen((v) => !v) : undefined}
      body={
        <div className="flex flex-col gap-1.5 rounded-md border border-[var(--g-line,#2d3036)] bg-[var(--g-card-2,#17181c)] p-2.5 font-mono text-[11.5px] select-text">
          {node.args && Object.keys(node.args).length > 0 && (
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Parameters:</span>
              <pre className="overflow-x-auto text-foreground/80 whitespace-pre-wrap">
                {JSON.stringify(node.args, null, 2)}
              </pre>
            </div>
          )}
          {node.details && node.details.length > 0 && (
            <div className="space-y-0.5 border-t border-[var(--g-line,#2d3036)] pt-1.5">
              {node.details.map((d, i) => (
                <div
                  key={i}
                  className={
                    d.tone === 'error'
                      ? 'text-rose-500 font-semibold'
                      : d.tone === 'add'
                        ? 'text-emerald-500'
                        : 'text-muted-foreground'
                  }
                >
                  {d.text}
                </div>
              ))}
            </div>
          )}
          {node.output && !node.details?.length && (
            <div className="space-y-0.5 border-t border-[var(--g-line,#2d3036)] pt-1.5">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Output:</span>
              <pre className="max-h-48 overflow-auto text-muted-foreground whitespace-pre-wrap">
                {node.output}
              </pre>
            </div>
          )}
        </div>
      }
    />
  );
}

export interface ThinkingStateProps {
  nodes?: TraceNode[];
  tools?: Record<string, ToolDefinition>;
  className?: string;
  defaultExpanded?: boolean;
}

export function ThinkingState({
  nodes = [],
  tools = DASHBOARD_TOOL_REGISTRY,
  className = '',
  defaultExpanded = true,
}: ThinkingStateProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);
  const total = nodes.length;
  if (total === 0) return null;

  const summary = toolGroupSummary(
    nodes.map((n) => ({ call: nodeToCall(n), is_error: n.status === 'failed' }))
  );
  const anyFailed = nodes.some((n) => n.status === 'failed');

  return (
    <div className={`flex w-full flex-col font-sans select-none my-1.5 ${className}`}>
      <style>{`
        @keyframes agent-row-in { from{opacity:0;transform:translateY(3px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((p) => !p)}
        className="group flex w-full cursor-pointer items-center gap-1.5 text-left text-[12px] leading-[18px] text-muted-foreground transition-colors hover:text-foreground"
        style={{ height: TOOL_GROUP_HEADER_HEIGHT }}
      >
        <span className="relative h-[18px] w-[22px] shrink-0">
          <ChevronDown
            aria-hidden="true"
            className={`absolute size-3.5 text-muted-foreground transition-transform ease-out ${FOLD_CLS}`}
            style={{ left: ACTIVITY_TRUNK_X - 7, top: 2, transform: `rotate(${expanded ? 0 : -90}deg)` }}
          />
        </span>
        <span className="min-w-0 truncate font-medium flex items-center gap-1.5">
          {anyFailed && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
          <span>{summary || 'Completed actions'}</span>
        </span>
      </button>

      <div
        className={`grid transition-[grid-template-rows,opacity] ease-out ${FOLD_CLS} ${
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col" style={{ paddingTop: CHIPS_TOP_PAD }}>
            {nodes.map((node, idx) => (
              <TracePillRow
                key={node.id ?? idx}
                node={node}
                toolRegistry={tools}
                first={idx === 0}
                last={idx === total - 1}
                index={idx}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
