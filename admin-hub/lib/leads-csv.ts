import type { InsertTedoraLeadInput } from '@/lib/tedora-leads';

export const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MiB
export const MAX_CSV_ROWS = 2000;

export const LEADS_CSV_TEMPLATE = [
  'client_name,client_email,company_name,phone,budget_range,timeline,problem_statement,goals,status',
  '"Sarah Jenkins","sarah@acmelabs.com","Acme Labs Ltd","+1 555 010 2030","$10,000 - $25,000","1 month","Manual lead triage and onboarding","Automate CRM intake and follow-up","new"',
  '"Daniel Okafor","daniel@northstar.io","Northstar Systems","+254 712 345 678","$5,000 - $10,000","2 - 3 months","Need unified client portal","Launch self-serve onboarding","scheduled"',
].join('\n');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_STATUSES = new Set([
  'new',
  'scheduled',
  'proposal_sent',
  'negotiating',
  'signed',
  'completed',
]);

type CanonicalField =
  | 'client_name'
  | 'first_name'
  | 'last_name'
  | 'client_email'
  | 'company_name'
  | 'phone'
  | 'budget_range'
  | 'timeline'
  | 'problem_statement'
  | 'goals'
  | 'status';

const HEADER_ALIASES: Record<string, CanonicalField> = {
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
  goals: 'goals',
  goal: 'goals',
  objective: 'goals',
  objectives: 'goals',
  status: 'status',
  stage: 'status',
  leadstatus: 'status',
};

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

function normalizeStatus(raw?: string): string {
  if (!raw) return 'new';
  const norm = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (VALID_STATUSES.has(norm)) return norm;
  if (norm === 'proposal') return 'proposal_sent';
  if (norm === 'needs_triage') return 'new';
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

export type ParsedLeadsCsvResult = {
  leads: InsertTedoraLeadInput[];
  skipped: Array<{ row: number; reason: string }>;
  duplicateEmailsInFile: number;
  detectedColumns: string[];
  totalRows: number;
};

/** Parse a CSV string into validated, deduplicated Tedora lead payloads. */
export function parseLeadsCsv(csvText: string): ParsedLeadsCsvResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      leads: [],
      skipped: [],
      duplicateEmailsInFile: 0,
      detectedColumns: rows[0]?.map((h) => h.trim()).filter(Boolean) ?? [],
      totalRows: 0,
    };
  }

  const headerRow = rows[0].map((h) => h.trim());
  const columnMap = new Map<CanonicalField, number>();
  headerRow.forEach((header, idx) => {
    const field = HEADER_ALIASES[normalizeHeader(header)];
    if (field && !columnMap.has(field)) {
      columnMap.set(field, idx);
    }
  });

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

  const getVal = (r: string[], field: CanonicalField): string => {
    const idx = columnMap.get(field);
    return idx !== undefined ? (r[idx] ?? '').trim() : '';
  };

  for (let i = 0; i < dataRows.length; i += 1) {
    const rowNumber = i + 2; // 1-based CSV line including header
    const r = dataRows[i];

    const rawEmail = getVal(r, 'client_email').toLowerCase();
    if (!rawEmail || !EMAIL_RE.test(rawEmail)) {
      skipped.push({
        row: rowNumber,
        reason: rawEmail ? `Invalid email "${rawEmail}"` : 'Missing email address',
      });
      continue;
    }

    if (seenEmails.has(rawEmail)) {
      duplicateEmailsInFile += 1;
      continue;
    }
    seenEmails.add(rawEmail);

    const company = getVal(r, 'company_name') || null;
    const explicitName = getVal(r, 'client_name');
    const combinedName = [getVal(r, 'first_name'), getVal(r, 'last_name')]
      .filter(Boolean)
      .join(' ')
      .trim();
    const clientName = explicitName || combinedName || company || nameFromEmail(rawEmail);

    leads.push({
      client_name: clientName,
      client_email: rawEmail,
      company_name: company,
      phone: getVal(r, 'phone') || null,
      budget_range: getVal(r, 'budget_range') || null,
      timeline: getVal(r, 'timeline') || null,
      problem_statement: getVal(r, 'problem_statement') || null,
      goals: getVal(r, 'goals') || null,
      status: normalizeStatus(getVal(r, 'status')),
    });
  }

  return {
    leads,
    skipped,
    duplicateEmailsInFile,
    detectedColumns: headerRow.filter(Boolean),
    totalRows: rows.length - 1,
  };
}
