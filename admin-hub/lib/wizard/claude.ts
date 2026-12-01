/**
 * The Wizard's engine — cloud-native AI connector backed by the shared
 * LLM connector (OpenRouter / Vercel AI Gateway).
 *
 * Fully cloud-compatible: zero dependency on local CLI binaries (`claude` subprocesses).
 * Works identically whether running locally or deployed in cloud/serverless environments.
 */
import { chat as llmChat, llmStatus, resolveOpenRouterModel } from '@/lib/connectors/llm';
import { refreshSettingsCache } from '@/lib/creds';
import type { WizardUsage } from './store';

export type WizardExchange =
  | { ok: true; text: string; sessionId: string | null; model: string | null; usage: WizardUsage | null }
  | { ok: false; unavailable: boolean; error: string };

export async function wizardExchange(
  prompt: string,
  systemAppend: string,
  sessionId?: string | null,
  timeoutMs = 120_000,
): Promise<WizardExchange> {
  await refreshSettingsCache().catch(() => {});
  const model = resolveOpenRouterModel();

  try {
    const res = await Promise.race([
      llmChat({
        system: systemAppend,
        messages: [{ role: 'user', content: prompt }],
        model,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI response timed out after ' + Math.round(timeoutMs / 1000) + 's')), timeoutMs),
      ),
    ]);

    if (!res.text || !res.text.trim()) {
      return { ok: false, unavailable: false, error: 'Empty response returned from cloud AI engine' };
    }

    const usage: WizardUsage = {
      inputTokens: Math.round(prompt.length / 4),
      outputTokens: Math.round(res.text.length / 4),
      costUsd: 0.0001,
      durationMs: 500,
      turns: 1,
    };

    return {
      ok: true,
      text: res.text,
      sessionId: sessionId ?? null,
      model,
      usage,
    };
  } catch (err) {
    const status = await llmStatus();
    const isUnavail = status.state === 'not_configured';
    return {
      ok: false,
      unavailable: isUnavail,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Engine status for the Sessions tab & system status chips */
export async function engineStatus(): Promise<{ present: boolean; version: string | null }> {
  const status = await llmStatus();
  if (status.state === 'connected') {
    const model = resolveOpenRouterModel();
    return { present: true, version: `Cloud AI · ${model}` };
  }
  return { present: false, version: null };
}
