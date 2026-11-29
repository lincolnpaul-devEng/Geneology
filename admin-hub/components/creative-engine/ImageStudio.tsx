'use client';

import * as React from 'react';
import { useState } from 'react';
import {
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { Campaign } from '@/lib/creative-engine/schemas';
import { api, type HealthSnapshot } from '@/components/creative-engine/api';
import { Btn, Chip, Input } from '@/components/creative-engine/skin';

export interface ImageStudioProps {
  campaign: Campaign | null;
  health: HealthSnapshot;
  readOnly?: boolean;
  onCampaign: (c: Campaign) => void;
  onClose?: () => void;
  campaigns?: { id: string; name: string }[];
  onSwitchCampaign?: (id: string) => void;
}

const MODELS = [
  {
    id: '@cf/black-forest-labs/flux-1-schnell',
    name: 'Flux 1 Schnell (Cloudflare)',
    badge: 'Recommended · Ultra Fast',
    description: 'Black Forest Labs 12B model running on Cloudflare Workers AI.',
  },
];

const PRESETS = [
  'Vertical 9:16 UGC social media ad for modern streetwear apparel on a sleek minimalist rack, warm studio lighting, 8k commercial photography.',
  'Minimalist luxury product display, sleek aesthetic, cinematic soft ambient lighting, clean background, photorealistic.',
  'Bold vibrant streetwear flat-lay composition, authentic street style, crisp details, natural daylight.',
];

export function ImageStudio({
  campaign,
  health,
  readOnly = false,
  onCampaign,
  onClose,
  campaigns = [],
  onSwitchCampaign,
}: ImageStudioProps) {
  const [model, setModel] = useState(MODELS[0].id);
  const [prompt, setPrompt] = useState(
    campaign?.concept.text
      ? `${campaign.concept.text}${campaign.concept.product ? `, ${campaign.concept.product}` : ''}, high quality commercial photography`
      : PRESETS[0],
  );
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '9:16' | '16:9'>('9:16');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestAsset, setLatestAsset] = useState<{ id: string; url: string; prompt: string } | null>(
    null,
  );

  const images = [...(campaign?.assets ?? []).filter((a) => a.kind === 'image')].reverse();

  const handleGenerate = async () => {
    if (busy || readOnly || prompt.trim().length < 5) return;
    setBusy(true);
    setError(null);
    try {
      let activeCampaign = campaign;
      if (!activeCampaign) {
        // Auto-create active campaign
        const created = await api.createCampaign({
          text: prompt.slice(0, 100),
          product: 'Ad Creative',
          audience: 'Target Audience',
          goal: 'unset',
        });
        activeCampaign = created.campaign;
        onCampaign(activeCampaign);
      }

      let res: any;
      try {
        res = await api.image({
          campaignId: activeCampaign.id,
          model,
          prompt: prompt.trim(),
          aspectRatio,
        });
      } catch (firstErr: any) {
        if (/campaign not found/i.test(firstErr?.message || '')) {
          // Auto-heal if campaign was missing on server
          const created = await api.createCampaign({
            text: prompt.slice(0, 100),
            product: 'Ad Creative',
            audience: 'Target Audience',
            goal: 'unset',
          });
          activeCampaign = created.campaign;
          onCampaign(activeCampaign);
          res = await api.image({
            campaignId: activeCampaign.id,
            model,
            prompt: prompt.trim(),
            aspectRatio,
          });
        } else {
          throw firstErr;
        }
      }

      // Immediately display the generated asset from response
      if (res?.asset) {
        const previewUrl = res.asset.dataUrl || res.asset.path;
        setLatestAsset({
          id: res.asset.id,
          url: previewUrl,
          prompt: prompt.trim(),
        });
        const assetObj = {
          id: res.asset.id,
          generationId: res.generationId,
          kind: 'image' as const,
          path: res.asset.path,
          thumbnailPath: res.asset.thumbnailPath || res.asset.path,
          sourceUrl: previewUrl,
          model,
          creditsCharged: 0,
          durationSec: null,
          at: new Date().toISOString(),
        };
        onCampaign({
          ...activeCampaign,
          assets: [...activeCampaign.assets, assetObj],
        });
      }

      // Sync latest server state
      try {
        const refreshed = await api.campaign(activeCampaign.id);
        if (refreshed?.campaign) onCampaign(refreshed.campaign);
      } catch {
        // Non-blocking
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image generation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 sm:p-6 text-[var(--p-ink)]">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--p-line)]">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 border border-orange-500/30 text-orange-400">
            <ImageIcon className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--p-ink)]">Cloudflare AI Image Studio</h2>
            <p className="text-xs text-[var(--p-muted)]">
              Generate commercial image ads directly using Cloudflare Workers AI with ephemeral 1-hour local storage.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {campaigns && campaigns.length > 0 && onSwitchCampaign && (
            <select
              value={campaign?.id ?? ''}
              onChange={(e) => onSwitchCampaign(e.target.value)}
              className="text-xs bg-[var(--p-card-2)] border border-[var(--p-line)] rounded-lg px-2.5 py-1.5 text-[var(--p-ink)] outline-none focus:border-orange-500"
              aria-label="Active campaign"
            >
              {!campaign && <option value="">Select campaign...</option>}
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name.slice(0, 36)}
                </option>
              ))}
            </select>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-[var(--p-line)] text-[var(--p-muted)] hover:text-[var(--p-ink)] hover:bg-[var(--p-card)] transition-colors"
              title="Close"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Controls & Prompt */}
        <div className="lg:col-span-7 space-y-4">
          {/* Model Selection */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--p-muted)] block mb-1.5">
              Generation Model
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModel(m.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    model === m.id
                      ? 'border-orange-500 bg-orange-500/10'
                      : 'border-[var(--p-line)] bg-[var(--p-card-2)] hover:border-[var(--p-line-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-[var(--p-ink)]">{m.name}</span>
                  </div>
                  <span className="inline-block rounded bg-orange-500/20 px-1.5 py-0.5 text-[9.5px] font-mono text-orange-300 mb-1">
                    {m.badge}
                  </span>
                  <p className="text-[11px] text-[var(--p-muted)] leading-relaxed">{m.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratio */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--p-muted)] block mb-1.5">
              Aspect Ratio
            </label>
            <div className="flex gap-2">
              {(['9:16', '1:1', '16:9'] as const).map((ratio) => (
                <Chip
                  key={ratio}
                  active={aspectRatio === ratio}
                  onClick={() => setAspectRatio(ratio)}
                >
                  {ratio === '9:16'
                    ? '9:16 (Story / TikTok)'
                    : ratio === '1:1'
                    ? '1:1 (Square Feed)'
                    : '16:9 (Landscape)'}
                </Chip>
              ))}
            </div>
          </div>

          {/* Prompt */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--p-muted)]">
                Image Ad Prompt
              </label>
              <span className="text-[10px] text-[var(--p-muted)] font-mono">
                {prompt.length}/2000
              </span>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Describe your product visual, environment, lighting and composition..."
              className="w-full rounded-xl border border-[var(--p-line)] bg-[var(--p-card-2)] p-3 text-xs text-[var(--p-ink)] placeholder-[var(--p-muted)] outline-none focus:border-orange-500 transition-colors"
            />
          </div>

          {/* Prompt Presets */}
          <div>
            <span className="text-[11px] text-[var(--p-muted)] block mb-1.5">Quick Inspiration Presets:</span>
            <div className="flex flex-col gap-1.5">
              {PRESETS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(p)}
                  className="text-left text-[11px] p-2 rounded-lg bg-[var(--p-card-2)] border border-[var(--p-line)] hover:border-orange-500/50 text-[var(--p-muted)] hover:text-[var(--p-ink)] transition-colors truncate"
                >
                  <Sparkles className="size-3 inline mr-1.5 text-orange-400" />
                  {p}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-xs">
              {error}
            </div>
          )}

          {/* Action Button */}
          <div className="pt-2">
            <Btn
              tone="ink"
              size="md"
              onClick={handleGenerate}
              disabled={busy || prompt.trim().length < 5 || readOnly}
              className="w-full justify-center !py-3 !rounded-xl !bg-orange-500 hover:!bg-orange-600 text-[var(--p-ink)] font-medium"
            >
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin mr-2" />
                  Generating with Cloudflare AI...
                </>
              ) : (
                <>
                  <Zap className="size-4 mr-2" />
                  Generate Image Ad
                </>
              )}
            </Btn>
            <p className="mt-2 text-center text-[10.5px] text-[var(--p-muted)]">
              Powered by Cloudflare Workers AI. Ephemerally stored for 1 hour for immediate download. Zero cloud persistence.
            </p>
          </div>
        </div>

        {/* Right column: Live Result & Gallery */}
        <div className="lg:col-span-5 flex flex-col space-y-4">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--p-muted)] block">
            Generated Output
          </label>

          {/* Latest Generated Image Preview Box */}
          <div className="flex-1 min-h-[320px] rounded-2xl border border-[var(--p-line)] bg-[var(--p-card-2)] flex flex-col items-center justify-center p-3 relative overflow-hidden">
            {busy ? (
              <div className="flex flex-col items-center text-center p-6 space-y-3">
                <Loader2 className="size-8 text-orange-400 animate-spin" />
                <p className="text-xs font-medium text-[var(--p-ink)]">
                  Dispatching to Cloudflare AI...
                </p>
                <p className="text-[11px] text-[var(--p-muted)] max-w-xs">
                  Running inference on {model.split('/').pop()}. Streaming raw asset to local media cache.
                </p>
              </div>
            ) : latestAsset || images[0]?.path ? (
              <div className="w-full h-full flex flex-col justify-between">
                <div className="relative rounded-xl overflow-hidden bg-[var(--p-card-2)] max-h-[380px] flex items-center justify-center">
                  <img
                    src={latestAsset?.url ?? images[0].path!}
                    alt="Generated Ad"
                    className="w-full h-full object-contain rounded-xl max-h-[360px]"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-[var(--p-line)]">
                  <span className="text-[11px] text-[var(--p-muted)] truncate max-w-[180px]">
                    {latestAsset?.id ?? images[0]?.id}
                  </span>
                  <a
                    href={`${latestAsset?.url ?? images[0].path!}?download=1`}
                    download={`image-ad-${latestAsset?.id ?? images[0]?.id}.png`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-[var(--p-ink)] text-xs font-medium transition-colors"
                  >
                    <Download className="size-3.5" />
                    Download PNG
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center p-6 space-y-2 text-[var(--p-muted)]">
                <ImageIcon className="size-10 stroke-[1.2] opacity-40" />
                <p className="text-xs">No image ads generated yet for this campaign.</p>
                <p className="text-[10.5px] max-w-xs opacity-75">
                  Pick a model, enter your prompt, and click Generate to see the result here.
                </p>
              </div>
            )}
          </div>

          {/* Past Image Assets Gallery */}
          {images.length > 0 && (
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--p-muted)] block mb-2">
                Recent Image Assets ({images.length})
              </span>
              <div className="grid grid-cols-4 gap-2">
                {images.slice(0, 8).map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      if (img.path) {
                        setLatestAsset({
                          id: img.id,
                          url: img.path,
                          prompt: 'Saved asset',
                        });
                      }
                    }}
                    className="relative aspect-square rounded-lg overflow-hidden border border-[var(--p-line)] hover:border-orange-500 transition-all bg-[var(--p-card-2)] group"
                  >
                    <img
                      src={img.path || img.thumbnailPath || ''}
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
