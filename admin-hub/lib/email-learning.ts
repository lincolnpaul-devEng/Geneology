import { resolveCred } from '@/lib/creds';
import { chat as llmChat } from '@/lib/connectors/llm';

export const EMAIL_RULE_CATEGORIES = [
  'tone',
  'length',
  'cta',
  'pricing',
  'factual',
  'greeting',
  'formatting',
  'personalization',
  'general',
] as const;

export type EmailRuleCategory = (typeof EMAIL_RULE_CATEGORIES)[number];

export const EMAIL_RULE_SCOPES = ['global', 'reply', 'outreach'] as const;
export type EmailRuleScope = (typeof EMAIL_RULE_SCOPES)[number];

export const EMAIL_RULE_STATUSES = ['active', 'candidate', 'paused'] as const;
export type EmailRuleStatus = (typeof EMAIL_RULE_STATUSES)[number];

export type EmailDraftStatus = 'pending' | 'sent_as_is' | 'sent_edited' | 'discarded';

export type EmailDraftRecord = {
  id: number;
  thread_ref: string | null;
  lead_id: string | null;
  to_email: string;
  original_subject: string;
  original_body: string;
  final_subject: string | null;
  final_body: string | null;
  context_summary: string | null;
  status: EmailDraftStatus;
  edit_ratio: number | null;
  rules_applied_ids: number[];
  lesson_extracted: boolean;
  lesson_summary: string | null;
  created_at: string;
  sent_at: string | null;
};

export type EmailLearningRuleRecord = {
  id: number;
  category: EmailRuleCategory;
  scope: EmailRuleScope;
  rule_text: string;
  normalized_key: string;
  status: EmailRuleStatus;
  source: 'edit_critic' | 'manual';
  confidence: number;
  occurrences: number;
  before_example: string | null;
  after_example: string | null;
  created_at: string;
  updated_at: string;
};

export type EmailEditExampleRecord = {
  id: number;
  draft_id: number | null;
  lead_id: string | null;
  category: EmailRuleCategory;
  context_summary: string;
  original_body: string;
  human_final: string;
  edit_ratio: number;
  lesson_summary: string;
  keywords: string[];
  created_at: string;
};

export type ExtractedDiffLesson = {
  category: EmailRuleCategory;
  scope: EmailRuleScope;
  rule: string;
  before?: string;
  after?: string;
};

export type ParsedDiffCritic = {
  summary: string;
  category: EmailRuleCategory;
  lessons: ExtractedDiffLesson[];
};

export type EmailLearningSnapshot = {
  totalDrafts: number;
  sentAsIs: number;
  sentEdited: number;
  approvalRate: number;
  avgEditRatio: number;
  activeRules: number;
  totalExamples: number;
  rules: EmailLearningRuleRecord[];
  examples: EmailEditExampleRecord[];
};

export type FinalizeDraftResult = {
  draftId: number;
  status: 'sent_as_is' | 'sent_edited';
  editRatio: number;
  lessonSummary: string;
  rulesLearned: number;
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'you',
  'your',
  'that',
  'this',
  'with',
  'have',
  'from',
  'they',
  'are',
  'was',
  'were',
  'will',
  'would',
  'can',
  'could',
  'our',
  'about',
  'just',
  'into',
  'what',
  'when',
  'where',
  'how',
  'who',
  'hey',
  'hi',
  'hello',
  'thanks',
  'best',
  'regards',
  'tedora',
  'limited',
]);

function normalizeTextTokens(raw: string): string[] {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .slice(0, 260);
}

/**
 * Word-level edit distance ratio in `[0, 1]`:
 * `0` means identical after whitespace normalization; `1` means completely rewritten.
 */
export function computeEditRatio(original: string, final: string): number {
  const normA = original.trim().replace(/\s+/g, ' ');
  const normB = final.trim().replace(/\s+/g, ' ');
  if (normA === normB) return 0;
  if (!normA || !normB) return 1;

  const a = normalizeTextTokens(normA);
  const b = normalizeTextTokens(normB);
  const m = a.length;
  const n = b.length;
  if (m === 0 && n === 0) return 0;
  if (m === 0 || n === 0) return 1;

  // 1D DP row for Longest Common Subsequence length
  let prev = new Uint16Array(n + 1);
  let curr = new Uint16Array(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = 0;
    const tokA = a[i - 1];
    for (let j = 1; j <= n; j++) {
      curr[j] = tokA === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], curr[j - 1]);
    }
    const swap = prev;
    prev = curr;
    curr = swap;
  }

  const lcs = prev[n];
  const ratio = 1 - (2 * lcs) / (m + n);
  return Math.round(Math.max(0, Math.min(1, ratio)) * 1000) / 1000;
}

/** Extract meaningful lowercase keywords for matching relevant historical human-edited examples. */
export function extractContextKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 12);
}

/** Normalized key used to deduplicate and reinforce repeated learned rules in Postgres. */
export function normalizeRuleKey(ruleText: string): string {
  return ruleText
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function coerceCategory(raw: unknown): EmailRuleCategory {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return (EMAIL_RULE_CATEGORIES as readonly string[]).includes(s) ? (s as EmailRuleCategory) : 'general';
}

function coerceScope(raw: unknown): EmailRuleScope {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return (EMAIL_RULE_SCOPES as readonly string[]).includes(s) ? (s as EmailRuleScope) : 'global';
}

/** Parse plain or markdown-fenced JSON output from the diff-critic LLM call safely. */
export function parseDiffCriticResponse(raw: string): ParsedDiffCritic {
  let text = raw.trim();
  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)\s*```$/);
  if (fenced) text = fenced[1].trim();
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }

  try {
    const parsed = JSON.parse(text) as {
      summary?: unknown;
      category?: unknown;
      lessons?: Array<{
        category?: unknown;
        scope?: unknown;
        rule?: unknown;
        before?: unknown;
        after?: unknown;
      }>;
    };
    const lessons: ExtractedDiffLesson[] = Array.isArray(parsed.lessons)
      ? parsed.lessons
          .filter((l) => typeof l?.rule === 'string' && l.rule.trim().length >= 8)
          .slice(0, 3)
          .map((l) => ({
            category: coerceCategory(l.category),
            scope: coerceScope(l.scope),
            rule: String(l.rule).trim().slice(0, 260),
            before: typeof l.before === 'string' && l.before.trim() ? l.before.trim().slice(0, 220) : undefined,
            after: typeof l.after === 'string' && l.after.trim() ? l.after.trim().slice(0, 220) : undefined,
          }))
      : [];

    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 240)
        : lessons[0]?.rule || 'Adjusted phrasing and structure';

    return {
      summary,
      category: coerceCategory(parsed.category ?? lessons[0]?.category),
      lessons,
    };
  } catch {
    return {
      summary: 'Human edited draft before sending',
      category: 'general',
      lessons: [],
    };
  }
}

/** Pick the top matching past human-edited examples for few-shot style grounding. */
export function selectRelevantExamples(
  examples: EmailEditExampleRecord[],
  queryText: string,
  limit = 3,
): EmailEditExampleRecord[] {
  if (examples.length === 0) return [];
  const querySet = new Set(extractContextKeywords(queryText));
  const scored = examples.map((ex, idx) => {
    let keywordOverlap = 0;
    for (const kw of ex.keywords ?? []) {
      if (querySet.has(kw)) keywordOverlap++;
    }
    let summaryOverlap = 0;
    if (keywordOverlap === 0 && querySet.size > 0) {
      for (const kw of extractContextKeywords(`${ex.context_summary} ${ex.lesson_summary}`)) {
        if (querySet.has(kw)) summaryOverlap++;
      }
    }
    return {
      ex,
      score: keywordOverlap * 2 + summaryOverlap + Math.max(0, 1 - idx * 0.05),
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.ex);
}

/**
 * Build the human-voice system addendum injected into every drafted email,
 * combining baseline human craft constraints, active learned rules, and past edit pairs.
 */
export function buildHumanPromptAddendum(
  rules: EmailLearningRuleRecord[],
  examples: EmailEditExampleRecord[],
): string {
  const activeRules = rules
    .filter((r) => r.status === 'active')
    .slice(0, 12);

  const lines: string[] = [
    'Human-Voice Craft Constraints:',
    '- Write like a busy, thoughtful founder typing a real 1:1 email: 3 to 5 crisp sentences unless detailed specs were asked for.',
    '- Never use hollow AI openers ("I hope this email finds you well", "Thank you for reaching out", "I wanted to circle back") or buzzwords ("seamless", "unlock", "revolutionize", "leverage", "delve").',
    '- Vary sentence rhythm naturally. Never wrap simple thoughts in bullet lists unless comparing options or timelines.',
  ];

  if (activeRules.length > 0) {
    lines.push('', 'Learned Operator Preferences (from prior corrections — follow strictly):');
    activeRules.forEach((r, idx) => {
      lines.push(`${idx + 1}. [${r.category}] ${r.rule_text}`);
    });
  }

  if (examples.length > 0) {
    lines.push('', 'Recent Edits Made by the Operator (mirror the Human Sent style):');
    examples.slice(0, 3).forEach((ex, idx) => {
      lines.push(
        `Example ${idx + 1} (${ex.lesson_summary || ex.category}):`,
        `  AI Draft Avoided: "${ex.original_body.replace(/\s+/g, ' ').trim().slice(0, 220)}"`,
        `  Human Sent Instead: "${ex.human_final.replace(/\s+/g, ' ').trim().slice(0, 260)}"`,
      );
    });
  }

  return lines.join('\n');
}

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = (resolveCred('SUPABASE_URL', []) || resolveCred('NEXT_PUBLIC_SUPABASE_URL', []) || '').trim().replace(/\/$/, '');
  const key = (resolveCred('SUPABASE_SERVICE_ROLE_KEY', []) || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

async function sbRest<T>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T | null> {
  const cfg = supabaseRestConfig();
  if (!cfg) return null;

  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    const msg = await res.text().catch(() => String(res.status));
    throw new Error(`Supabase REST ${res.status}: ${msg.slice(0, 240)}`);
  }

  const txt = await res.text().catch(() => '');
  return txt ? (JSON.parse(txt) as T) : null;
}

/** Save a generated AI draft so edits made before sending can be measured and learned from. */
export async function recordAiDraft(params: {
  threadRef?: string | null;
  leadId?: string | null;
  toEmail: string;
  originalSubject: string;
  originalBody: string;
  contextSummary?: string;
  rulesAppliedIds?: number[];
}): Promise<{ id: number } | null> {
  if (!supabaseRestConfig()) return null;
  try {
    const created = await sbRest<EmailDraftRecord[]>('email_drafts', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        thread_ref: params.threadRef ?? null,
        lead_id: params.leadId ?? null,
        to_email: params.toEmail.trim().toLowerCase(),
        original_subject: params.originalSubject || '(no subject)',
        original_body: params.originalBody,
        context_summary: params.contextSummary?.slice(0, 400) ?? null,
        status: 'pending',
        rules_applied_ids: params.rulesAppliedIds ?? [],
      },
    });
    const id = created?.[0]?.id;
    return typeof id === 'number' ? { id } : null;
  } catch (err) {
    console.warn('[email-learning] recordAiDraft skipped:', (err as Error).message);
    return null;
  }
}

/** Fetch active learned rules and top matching human-edited examples for prompt injection. */
export async function getActiveLearningContext(queryText: string): Promise<{
  rules: EmailLearningRuleRecord[];
  examples: EmailEditExampleRecord[];
}> {
  if (!supabaseRestConfig()) return { rules: [], examples: [] };
  try {
    const [rules, examples] = await Promise.all([
      sbRest<EmailLearningRuleRecord[]>(
        'email_learning_rules?status=eq.active&order=occurrences.desc,updated_at.desc&limit=16',
      ).then((r) => r ?? []),
      sbRest<EmailEditExampleRecord[]>(
        'email_edit_examples?order=created_at.desc&limit=24',
      ).then((r) => r ?? []),
    ]);
    return {
      rules,
      examples: selectRelevantExamples(examples, queryText, 3),
    };
  } catch {
    return { rules: [], examples: [] };
  }
}

async function runDiffCritic(params: {
  contextSummary: string;
  originalBody: string;
  finalBody: string;
}): Promise<ParsedDiffCritic> {
  const system = [
    'You are an executive communication coach comparing an AI-generated email draft against what a human founder actually sent.',
    'Identify 1 to 3 concrete, reusable rules explaining what the human fixed (e.g., tone, length, CTA timing, pricing framing, greeting, formatting, specificity).',
    'Output strictly valid JSON with shape:',
    '{"summary":"one concise sentence describing what the human changed","category":"tone|length|cta|pricing|factual|greeting|formatting|personalization|general","lessons":[{"category":"cta","scope":"global|reply|outreach","rule":"Imperative rule under 160 chars","before":"short snippet replaced","after":"short snippet human preferred"}]}',
    'Make every rule concrete and reusable for future emails — never mention specific client names inside `rule`.',
  ].join('\n');

  const user = [
    `Context: ${params.contextSummary || 'Client reply email'}`,
    '',
    '=== AI Draft ===',
    params.originalBody.slice(0, 1500),
    '',
    '=== Human Sent Final ===',
    params.finalBody.slice(0, 1500),
  ].join('\n');

  const res = await llmChat({
    system,
    messages: [{ role: 'user', content: user }],
  });
  return parseDiffCriticResponse(res.text);
}

/**
 * Compare the final sent email against the stored AI draft, record approval/edit metrics,
 * and extract reusable rules & before/after examples whenever the operator edited it.
 */
export async function finalizeDraftAndLearn(params: {
  draftId: number;
  finalSubject?: string;
  finalBody: string;
}): Promise<FinalizeDraftResult | null> {
  if (!supabaseRestConfig()) return null;
  try {
    const rows = await sbRest<EmailDraftRecord[]>(`email_drafts?id=eq.${params.draftId}&limit=1`);
    const draft = rows?.[0];
    if (!draft) return null;

    const editRatio = computeEditRatio(draft.original_body, params.finalBody);
    const nowIso = new Date().toISOString();
    const isUnchanged = editRatio <= 0.08;

    if (isUnchanged) {
      await sbRest(`email_drafts?id=eq.${draft.id}`, {
        method: 'PATCH',
        body: {
          final_subject: params.finalSubject ?? draft.original_subject,
          final_body: params.finalBody,
          status: 'sent_as_is',
          edit_ratio: editRatio,
          lesson_summary: 'Approved as drafted',
          sent_at: nowIso,
        },
      });
      return {
        draftId: draft.id,
        status: 'sent_as_is',
        editRatio,
        lessonSummary: 'Approved as drafted',
        rulesLearned: 0,
      };
    }

    let critic: ParsedDiffCritic = {
      summary: 'Human refined tone and phrasing before sending',
      category: 'tone',
      lessons: [],
    };
    try {
      critic = await runDiffCritic({
        contextSummary: draft.context_summary || `${draft.original_subject} (${draft.to_email})`,
        originalBody: draft.original_body,
        finalBody: params.finalBody,
      });
    } catch {
      // keep fallback summary so edit comparison still persists cleanly
    }

    let rulesLearned = 0;
    for (const lesson of critic.lessons) {
      const normalizedKey = normalizeRuleKey(lesson.rule);
      if (!normalizedKey) continue;
      const existing = await sbRest<EmailLearningRuleRecord[]>(
        `email_learning_rules?normalized_key=eq.${encodeURIComponent(normalizedKey)}&limit=1`,
      );
      if (existing && existing[0]) {
        const cur = existing[0];
        await sbRest(`email_learning_rules?id=eq.${cur.id}`, {
          method: 'PATCH',
          body: {
            occurrences: (cur.occurrences || 1) + 1,
            confidence: Math.min(0.98, Math.round(((cur.confidence || 0.75) + 0.08) * 100) / 100),
            ...(lesson.before ? { before_example: lesson.before } : {}),
            ...(lesson.after ? { after_example: lesson.after } : {}),
            updated_at: nowIso,
          },
        });
      } else {
        await sbRest('email_learning_rules', {
          method: 'POST',
          body: {
            category: lesson.category,
            scope: lesson.scope,
            rule_text: lesson.rule,
            normalized_key: normalizedKey,
            status: 'active',
            source: 'edit_critic',
            confidence: 0.78,
            occurrences: 1,
            before_example: lesson.before ?? null,
            after_example: lesson.after ?? null,
            updated_at: nowIso,
          },
        });
      }
      rulesLearned++;
    }

    await Promise.all([
      sbRest(`email_drafts?id=eq.${draft.id}`, {
        method: 'PATCH',
        body: {
          final_subject: params.finalSubject ?? draft.original_subject,
          final_body: params.finalBody,
          status: 'sent_edited',
          edit_ratio: editRatio,
          lesson_extracted: true,
          lesson_summary: critic.summary,
          sent_at: nowIso,
        },
      }),
      sbRest('email_edit_examples', {
        method: 'POST',
        body: {
          draft_id: draft.id,
          lead_id: draft.lead_id,
          category: critic.category,
          context_summary: draft.context_summary || draft.original_subject,
          original_body: draft.original_body,
          human_final: params.finalBody,
          edit_ratio: editRatio,
          lesson_summary: critic.summary,
          keywords: extractContextKeywords(
            `${draft.original_subject} ${draft.context_summary ?? ''} ${params.finalBody}`,
          ),
        },
      }),
    ]);

    return {
      draftId: draft.id,
      status: 'sent_edited',
      editRatio,
      lessonSummary: critic.summary,
      rulesLearned,
    };
  } catch (err) {
    console.warn('[email-learning] finalizeDraftAndLearn skipped:', (err as Error).message);
    return null;
  }
}

export async function getEmailLearningSnapshot(): Promise<EmailLearningSnapshot> {
  if (!supabaseRestConfig()) {
    return {
      totalDrafts: 0,
      sentAsIs: 0,
      sentEdited: 0,
      approvalRate: 0,
      avgEditRatio: 0,
      activeRules: 0,
      totalExamples: 0,
      rules: [],
      examples: [],
    };
  }

  try {
    const [drafts, rules, examples] = await Promise.all([
      sbRest<Pick<EmailDraftRecord, 'id' | 'status' | 'edit_ratio'>[]>(
        'email_drafts?select=id,status,edit_ratio&order=created_at.desc&limit=200',
      ).then((r) => r ?? []),
      sbRest<EmailLearningRuleRecord[]>(
        'email_learning_rules?order=status.asc,occurrences.desc,updated_at.desc&limit=60',
      ).then((r) => r ?? []),
      sbRest<EmailEditExampleRecord[]>(
        'email_edit_examples?order=created_at.desc&limit=20',
      ).then((r) => r ?? []),
    ]);

    const finalized = drafts.filter((d) => d.status === 'sent_as_is' || d.status === 'sent_edited');
    const sentAsIs = finalized.filter((d) => d.status === 'sent_as_is').length;
    const sentEdited = finalized.filter((d) => d.status === 'sent_edited').length;
    const approvalRate = finalized.length > 0 ? Math.round((sentAsIs / finalized.length) * 100) : 0;
    const avgEditRatio =
      finalized.length > 0
        ? Math.round(
            (finalized.reduce((sum, d) => sum + (typeof d.edit_ratio === 'number' ? d.edit_ratio : 0), 0) /
              finalized.length) *
              1000,
          ) / 1000
        : 0;

    return {
      totalDrafts: drafts.length,
      sentAsIs,
      sentEdited,
      approvalRate,
      avgEditRatio,
      activeRules: rules.filter((r) => r.status === 'active').length,
      totalExamples: examples.length,
      rules,
      examples,
    };
  } catch {
    return {
      totalDrafts: 0,
      sentAsIs: 0,
      sentEdited: 0,
      approvalRate: 0,
      avgEditRatio: 0,
      activeRules: 0,
      totalExamples: 0,
      rules: [],
      examples: [],
    };
  }
}

export async function createManualLearningRule(params: {
  ruleText: string;
  category?: EmailRuleCategory;
  scope?: EmailRuleScope;
}): Promise<EmailLearningRuleRecord | null> {
  if (!supabaseRestConfig()) return null;
  const ruleText = params.ruleText.trim().slice(0, 260);
  const normalizedKey = normalizeRuleKey(ruleText);
  if (!ruleText || !normalizedKey) return null;

  const nowIso = new Date().toISOString();
  const rows = await sbRest<EmailLearningRuleRecord[]>(
    'email_learning_rules?on_conflict=normalized_key',
    {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: {
        category: coerceCategory(params.category),
        scope: coerceScope(params.scope),
        rule_text: ruleText,
        normalized_key: normalizedKey,
        status: 'active',
        source: 'manual',
        confidence: 0.95,
        occurrences: 1,
        updated_at: nowIso,
      },
    },
  );
  return rows?.[0] ?? null;
}

export async function updateLearningRule(params: {
  id: number;
  status?: EmailRuleStatus;
  ruleText?: string;
  category?: EmailRuleCategory;
  scope?: EmailRuleScope;
}): Promise<EmailLearningRuleRecord | null> {
  if (!supabaseRestConfig()) return null;
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (params.status) patch.status = params.status;
  if (params.category) patch.category = coerceCategory(params.category);
  if (params.scope) patch.scope = coerceScope(params.scope);
  if (typeof params.ruleText === 'string' && params.ruleText.trim()) {
    patch.rule_text = params.ruleText.trim().slice(0, 260);
    patch.normalized_key = normalizeRuleKey(params.ruleText);
  }
  const rows = await sbRest<EmailLearningRuleRecord[]>(`email_learning_rules?id=eq.${params.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: patch,
  });
  return rows?.[0] ?? null;
}

export async function deleteLearningRule(id: number): Promise<boolean> {
  if (!supabaseRestConfig()) return false;
  await sbRest(`email_learning_rules?id=eq.${id}`, { method: 'DELETE' });
  return true;
}
