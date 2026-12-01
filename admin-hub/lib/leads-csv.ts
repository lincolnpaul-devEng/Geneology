import type { InsertTedoraLeadInput } from '@/lib/tedora-leads';

export const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MiB
export const MAX_CSV_ROWS = 2000;

export const LEADS_CSV_TEMPLATE = [
  'client_name,client_email,company_name,phone,budget_range,timeline,problem_statement,goals,status',
  '"Sarah Jenkins","sarah@acmelabs.com","Acme Labs Ltd","+1 555 010 2030","$10,000 - $25,000","1 month","Manual lead triage and onboarding","Automate CRM intake and follow-up","new"',
  '"Daniel Okafor","daniel@northstar.io","Northstar Systems","+254 712 345 678","$5,000 - $10,000","2 - 3 months","Need unified client portal","Launch self-serve onboarding","scheduled"',
].join('\n');

export const VALID_LEAD_STATUSES = [
  'new',
  'scheduled',
  'proposal_sent',
  'negotiating',
  'signed',
  'completed',
] as const;

export type LeadStatusValue = (typeof VALID_LEAD_STATUSES)[number];

export type LeadCsvMappingPlan = {
  client_name: string | null;
  first_name: string | null;
  last_name: string | null;
  client_email: string | null;
  company_name: string | null;
  phone: string | null;
  budget_range: string | null;
  timeline: string | null;
  goals: string | null;
  problem_statement: string | null;
  context_columns: string[];
  status: string | null;
  status_map: Record<string, LeadStatusValue>;
  summary: string;
  source: 'ai' | 'heuristic';
};

export type ParsedLeadsCsvResult = {
  leads: InsertTedoraLeadInput[];
  skipped: Array<{ row: number; reason: string }>;
  duplicateEmailsInFile: number;
  detectedColumns: string[];
  totalRows: number;
  headerOnly: boolean;
  mapping: LeadCsvMappingPlan;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUS_SET = new Set<string>(VALID_LEAD_STATUSES);

type PrimaryField =
  | 'client_name'
  | 'first_name'
  | 'last_name'
  | 'client_email'
  | 'company_name'
  | 'phone'
  | 'budget_range'
  | 'timeline'
  | 'goals'
  | 'problem_statement'
  | 'status';

const PRIMARY_FIELDS: readonly PrimaryField[] = [
  'client_name',
  'first_name',
  'last_name',
  'client_email',
  'company_name',
  'phone',
  'budget_range',
  'timeline',
  'goals',
  'problem_statement',
  'status',
];

const HEADER_ALIASES: Record<string, PrimaryField> = {
  clientname: 'client_name',
  name: 'client_name',
  fullname: 'client_name',
  contact: 'client_name',
  contactname: 'client_name',
  leadname: 'client_name',
  person: 'client_name',
  firstname: 'first_name',
  first: 'first_name',
  givenname: 'first_name',
  lastname: 'last_name',
  last: 'last_name',
  surname: 'last_name',
  familyname: 'last_name',
  clientemail: 'client_email',
  email: 'client_email',
  emailaddress: 'client_email',
  workemail: 'client_email',
  businessemail: 'client_email',
  contactemail: 'client_email',
  mail: 'client_email',
  companyname: 'company_name',
  company: 'company_name',
  organization: 'company_name',
  organisation: 'company_name',
  org: 'company_name',
  business: 'company_name',
  account: 'company_name',
  employer: 'company_name',
  phone: 'phone',
  phonenumber: 'phone',
  mobile: 'phone',
  whatsapp: 'phone',
  whatsappnumber: 'phone',
  tel: 'phone',
  telephone: 'phone',
  cell: 'phone',
  budgetrange: 'budget_range',
  budget: 'budget_range',
  dealvalue: 'budget_range',
  value: 'budget_range',
  estbudget: 'budget_range',
  timeline: 'timeline',
  timeframe: 'timeline',
  targettimeline: 'timeline',
  problemstatement: 'problem_statement',
  problem: 'problem_statement',
  notes: 'problem_statement',
  note: 'problem_statement',
  description: 'problem_statement',
  message: 'problem_statement',
  comments: 'problem_statement',
  summary: 'problem_statement',
  painpoint: 'problem_statement',
  lastreply: 'problem_statement',
  goals: 'goals',
  goal: 'goals',
  objective: 'goals',
  objectives: 'goals',
  status: 'status',
  stage: 'status',
  leadstatus: 'status',
};

const CONTEXT_ALIASES = new Set([
  'jobtitle',
  'title',
  'role',
  'position',
  'linkedin',
  'linkedinurl',
  'domain',
  'website',
  'url',
  'companysize',
  'employees',
  'headcount',
  'industry',
  'country',
  'location',
  'city',
  'region',
  'campaign',
  'source',
  'leadsource',
  'lastreply',
  'replied',
]);

function normalizeHeader(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function detectDelimiter(text: string): ',' | ';' | '\t' {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  let inQuotes = false;
  let commas = 0;
  let semis = 0;
  let tabs = 0;
  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas += 1;
      else if (ch === ';') semis += 1;
      else if (ch === '\t') tabs += 1;
    }
  }
  if (commas > 0) return ',';
  if (semis > 0 && semis >= tabs) return ';';
  if (tabs > 0) return '\t';
  return ',';
}

/**
 * RFC 4180 CSV parser handling BOM, CRLF/LF, quoted fields with embedded
 * commas or newlines, escaped quotes (""), and semicolon/tab delimiter fallback.
 */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((v) => v.trim().length > 0));
}

function normalizeStatusValue(
  raw: string | undefined,
  statusMap?: Record<string, LeadStatusValue>,
): LeadStatusValue {
  if (!raw || !raw.trim()) return 'new';
  const trimmed = raw.trim().toLowerCase();
  if (statusMap && VALID_STATUS_SET.has(statusMap[trimmed])) {
    return statusMap[trimmed];
  }
  const norm = trimmed.replace(/[\s-]+/g, '_');
  if (VALID_STATUS_SET.has(norm)) {
    return norm as LeadStatusValue;
  }
  if (['replied', 'interested', 'positive', 'in_discussion', 'active'].includes(norm)) {
    return 'negotiating';
  }
  if (['booked', 'meeting', 'demo', 'call', 'call_scheduled'].includes(norm)) {
    return 'scheduled';
  }
  if (norm === 'proposal' || norm === 'quoted') {
    return 'proposal_sent';
  }
  if (['won', 'closed', 'closed_won', 'customer'].includes(norm)) {
    return 'signed';
  }
  if (['done', 'finished'].includes(norm)) {
    return 'completed';
  }
  return 'new';
}

function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'Prospect';
  const words = local
    .split(/[._+-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.join(' ') || 'Prospect';
}

function buildPlanSummary(plan: Omit<LeadCsvMappingPlan, 'summary' | 'source'>): string {
  const mapped: string[] = [];
  if (plan.client_name) mapped.push(plan.client_name);
  else if (plan.first_name || plan.last_name) {
    mapped.push([plan.first_name, plan.last_name].filter(Boolean).join(' + '));
  }
  if (plan.client_email) mapped.push(plan.client_email);
  if (plan.company_name) mapped.push(plan.company_name);
  if (plan.phone) mapped.push(plan.phone);
  if (plan.budget_range) mapped.push(plan.budget_range);
  if (plan.timeline) mapped.push(plan.timeline);
  if (plan.goals) mapped.push(plan.goals);
  if (plan.problem_statement) mapped.push(plan.problem_statement);
  if (plan.status) mapped.push(plan.status);

  const extra =
    plan.context_columns.length > 0
      ? `; captured context from ${plan.context_columns.slice(0, 4).join(', ')}${plan.context_columns.length > 4 ? ` (+${plan.context_columns.length - 4})` : ''}`
      : '';
  return `Mapped ${mapped.join(', ') || 'available columns'}${extra}; uncaptured fields remain blank.`;
}

/**
 * Deterministic column mapper used directly or as the safe fallback behind AI mapping.
 */
export function buildHeuristicMappingPlan(
  headers: string[],
  sampleRows: string[][] = [],
): LeadCsvMappingPlan {
  const cleanHeaders = headers.map((h) => h.trim()).filter(Boolean);
  const assigned: Record<PrimaryField, string | null> = {
    client_name: null,
    first_name: null,
    last_name: null,
    client_email: null,
    company_name: null,
    phone: null,
    budget_range: null,
    timeline: null,
    goals: null,
    problem_statement: null,
    status: null,
  };

  for (const header of cleanHeaders) {
    const field = HEADER_ALIASES[normalizeHeader(header)];
    if (field && !assigned[field]) {
      assigned[field] = header;
    }
  }

  // Content-based email column detection when header uses a non-standard label
  if (!assigned.client_email && sampleRows.length > 0) {
    for (let colIdx = 0; colIdx < cleanHeaders.length; colIdx += 1) {
      if (sampleRows.some((r) => EMAIL_RE.test((r[colIdx] ?? '').trim()))) {
        assigned.client_email = cleanHeaders[colIdx];
        break;
      }
    }
  }

  const usedHeaders = new Set(
    PRIMARY_FIELDS.map((f) => assigned[f]).filter((h): h is string => Boolean(h)),
  );
  const context_columns = cleanHeaders.filter(
    (h) => !usedHeaders.has(h) && CONTEXT_ALIASES.has(normalizeHeader(h)),
  );

  const base = {
    ...assigned,
    context_columns,
    status_map: {} as Record<string, LeadStatusValue>,
  };

  return {
    ...base,
    summary: buildPlanSummary(base),
    source: 'heuristic',
  };
}

/**
 * Validate any AI-suggested mapping plan against real CSV headers and allowed DB statuses.
 * Any unknown/hallucinated column names are dropped or fall back to heuristic values.
 */
export function sanitizeMappingPlan(
  raw: Partial<LeadCsvMappingPlan>,
  headers: string[],
  fallback: LeadCsvMappingPlan,
): LeadCsvMappingPlan {
  const byExact = new Map<string, string>();
  const byNorm = new Map<string, string>();
  for (const rawHeader of headers) {
    const h = rawHeader.trim();
    if (!h) continue;
    byExact.set(h.toLowerCase(), h);
    byNorm.set(normalizeHeader(h), h);
  }

  const resolveHeader = (candidate: unknown): string | null | undefined => {
    if (candidate === null) return null;
    if (typeof candidate !== 'string') return undefined;
    const trimmed = candidate.trim();
    if (!trimmed) return null;
    return byExact.get(trimmed.toLowerCase()) ?? byNorm.get(normalizeHeader(trimmed)) ?? undefined;
  };

  const resolved: Record<PrimaryField, string | null> = {
    client_name: fallback.client_name,
    first_name: fallback.first_name,
    last_name: fallback.last_name,
    client_email: fallback.client_email,
    company_name: fallback.company_name,
    phone: fallback.phone,
    budget_range: fallback.budget_range,
    timeline: fallback.timeline,
    goals: fallback.goals,
    problem_statement: fallback.problem_statement,
    status: fallback.status,
  };

  for (const field of PRIMARY_FIELDS) {
    if (field in raw) {
      const match = resolveHeader(raw[field]);
      if (match !== undefined) {
        resolved[field] = match;
      }
    }
  }

  const used = new Set(
    PRIMARY_FIELDS.map((f) => resolved[f]).filter((h): h is string => Boolean(h)),
  );

  const seenContext = new Set<string>();
  const context_columns: string[] = [];
  const rawContext = Array.isArray(raw.context_columns)
    ? raw.context_columns
    : fallback.context_columns;
  for (const col of rawContext) {
    const matched = resolveHeader(col);
    if (matched && !used.has(matched) && !seenContext.has(matched)) {
      seenContext.add(matched);
      context_columns.push(matched);
    }
  }

  const status_map: Record<string, LeadStatusValue> = {};
  if (raw.status_map && typeof raw.status_map === 'object' && !Array.isArray(raw.status_map)) {
    for (const [k, v] of Object.entries(raw.status_map)) {
      if (typeof v === 'string' && VALID_STATUS_SET.has(v)) {
        status_map[k.trim().toLowerCase()] = v as LeadStatusValue;
      }
    }
  }

  const summary =
    typeof raw.summary === 'string' && raw.summary.trim().length > 0
      ? raw.summary.trim().slice(0, 220)
      : buildPlanSummary({ ...resolved, context_columns, status_map });

  return {
    ...resolved,
    context_columns,
    status_map,
    summary,
    source: raw.source === 'ai' ? 'ai' : fallback.source,
  };
}

/**
 * Apply a validated mapping plan onto parsed CSV rows. Uncaptured columns remain `null`.
 */
export function applyLeadCsvMapping(
  rows: string[][],
  plan: LeadCsvMappingPlan,
): ParsedLeadsCsvResult {
  if (rows.length === 0) {
    return {
      leads: [],
      skipped: [],
      duplicateEmailsInFile: 0,
      detectedColumns: [],
      totalRows: 0,
      headerOnly: false,
      mapping: plan,
    };
  }

  const headerRow = rows[0].map((h) => h.trim());
  const detectedColumns = headerRow.filter(Boolean);
  if (rows.length === 1) {
    return {
      leads: [],
      skipped: [],
      duplicateEmailsInFile: 0,
      detectedColumns,
      totalRows: 0,
      headerOnly: true,
      mapping: plan,
    };
  }

  const headerIdx = new Map<string, number>();
  headerRow.forEach((h, idx) => {
    if (h && !headerIdx.has(h)) headerIdx.set(h, idx);
  });

  const mappedIndices = new Set<number>();
  const idxFor = (col: string | null): number | undefined => {
    if (!col) return undefined;
    const i = headerIdx.get(col);
    if (i !== undefined) mappedIndices.add(i);
    return i;
  };

  const nameIdx = idxFor(plan.client_name);
  const firstIdx = idxFor(plan.first_name);
  const lastIdx = idxFor(plan.last_name);
  const emailIdx = idxFor(plan.client_email);
  const companyIdx = idxFor(plan.company_name);
  const phoneIdx = idxFor(plan.phone);
  const budgetIdx = idxFor(plan.budget_range);
  const timelineIdx = idxFor(plan.timeline);
  const goalsIdx = idxFor(plan.goals);
  const problemIdx = idxFor(plan.problem_statement);
  const statusIdx = idxFor(plan.status);

  const contextPairs = plan.context_columns
    .map((h) => ({ header: h, idx: headerIdx.get(h) }))
    .filter((p): p is { header: string; idx: number } => p.idx !== undefined);
  for (const p of contextPairs) mappedIndices.add(p.idx);

  const cellAt = (r: string[], idx: number | undefined): string =>
    idx !== undefined ? (r[idx] ?? '').trim() : '';

  const dataRows = rows.slice(1, MAX_CSV_ROWS + 1);
  const skipped: Array<{ row: number; reason: string }> = [];
  if (rows.length - 1 > MAX_CSV_ROWS) {
    skipped.push({
      row: MAX_CSV_ROWS + 2,
      reason: `Row limit exceeded (${MAX_CSV_ROWS} max rows per upload).`,
    });
  }

  const leads: InsertTedoraLeadInput[] = [];
  const seenEmails = new Set<string>();
  let duplicateEmailsInFile = 0;

  for (let i = 0; i < dataRows.length; i += 1) {
    const rowNumber = i + 2;
    const r = dataRows[i];

    const rawEmailCell = cellAt(r, emailIdx).toLowerCase();
    let finalEmail = '';
    if (rawEmailCell) {
      if (!EMAIL_RE.test(rawEmailCell)) {
        skipped.push({ row: rowNumber, reason: `Invalid email "${rawEmailCell}"` });
        continue;
      }
      finalEmail = rawEmailCell;
    } else {
      for (let c = 0; c < r.length; c += 1) {
        if (mappedIndices.has(c)) continue;
        const candidate = (r[c] ?? '').trim().toLowerCase();
        if (EMAIL_RE.test(candidate)) {
          finalEmail = candidate;
          break;
        }
      }
    }

    if (finalEmail) {
      if (seenEmails.has(finalEmail)) {
        duplicateEmailsInFile += 1;
        continue;
      }
      seenEmails.add(finalEmail);
    }

    const company = cellAt(r, companyIdx) || null;
    const phone = cellAt(r, phoneIdx) || null;
    const explicitName = cellAt(r, nameIdx);
    const combinedName = [cellAt(r, firstIdx), cellAt(r, lastIdx)]
      .filter(Boolean)
      .join(' ')
      .trim();
    const clientName =
      explicitName || combinedName || company || (finalEmail ? nameFromEmail(finalEmail) : '') || phone || '';

    if (!finalEmail && !clientName) {
      skipped.push({ row: rowNumber, reason: 'Missing lead name, company, email, and phone' });
      continue;
    }

    const problemParts: string[] = [];
    const primaryProblem = cellAt(r, problemIdx);
    if (primaryProblem) problemParts.push(primaryProblem);
    for (const ctx of contextPairs) {
      const val = cellAt(r, ctx.idx);
      if (val) problemParts.push(`${ctx.header}: ${val}`);
    }

    leads.push({
      client_name: clientName,
      client_email: finalEmail,
      company_name: company,
      phone,
      budget_range: cellAt(r, budgetIdx) || null,
      timeline: cellAt(r, timelineIdx) || null,
      goals: cellAt(r, goalsIdx) || null,
      problem_statement: problemParts.length > 0 ? problemParts.join(' · ') : null,
      status: normalizeStatusValue(cellAt(r, statusIdx), plan.status_map),
    });
  }

  return {
    leads,
    skipped,
    duplicateEmailsInFile,
    detectedColumns,
    totalRows: rows.length - 1,
    headerOnly: false,
    mapping: plan,
  };
}

/** Parse a CSV string using the heuristic mapper (no network calls). */
export function parseLeadsCsv(csvText: string): ParsedLeadsCsvResult {
  const rows = parseCsvRows(csvText);
  const headers = rows[0]?.map((h) => h.trim()).filter(Boolean) ?? [];
  const plan = buildHeuristicMappingPlan(headers, rows.slice(1, 6));
  return applyLeadCsvMapping(rows, plan);
}
