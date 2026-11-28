'use client';

import * as React from 'react';
import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MarkdownView } from '@/components/MarkdownView';

function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export type DeepSearchSource = {
  title: string;
  url: string;
  snippet?: string;
  domain?: string;
  author?: string;
};

export interface GrokDeepSearchRailProps {
  isSearching?: boolean;
  queries?: string[];
  sources?: DeepSearchSource[];
  reasoning?: string;
  durationMs?: number;
  className?: string;
}

export function GrokDeepSearchRail({
  isSearching = false,
  queries = [],
  sources = [],
  reasoning,
  durationMs,
  className,
}: GrokDeepSearchRailProps) {
  const [expanded, setExpanded] = useState(false);

  const hasContent = Boolean(
    isSearching || queries.length > 0 || sources.length > 0 || reasoning,
  );
  if (!hasContent) return null;

  const durationSec = durationMs ? (durationMs / 1000).toFixed(1) : null;

  return (
    <div
      className={cn(
        'my-2.5 overflow-hidden rounded-xl border border-border/40 bg-background/60 backdrop-blur-md text-xs transition-all',
        className,
      )}
    >
      {/* Header bar: Grok DeepSearch Status & Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted/40 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex size-5 items-center justify-center rounded-md bg-primary/10 text-primary">
            {isSearching ? (
              <Search className="size-3 animate-pulse" />
            ) : (
              <Sparkles className="size-3" />
            )}
          </span>
          <span className="font-medium text-foreground truncate">
            {isSearching
              ? 'Grok DeepSearch in progress…'
              : durationSec
              ? `Thought & searched for ${durationSec}s`
              : 'Grok DeepSearch Reasoning & Sources'}
          </span>
          {sources.length > 0 && (
            <span className="rounded-full bg-muted/80 px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
              {sources.length} {sources.length === 1 ? 'source' : 'sources'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground shrink-0">
          <span className="text-[11px]">{expanded ? 'Hide' : 'Inspect'}</span>
          {expanded ? (
            <ChevronDown className="size-3.5" />
          ) : (
            <ChevronRight className="size-3.5" />
          )}
        </div>
      </button>

      {/* Expandable DeepSearch Details: Queries, Sources, & Thought */}
      {expanded && (
        <div className="border-t border-border/30 bg-muted/20 p-3 space-y-3">
          {/* Queries Executed */}
          {queries.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Search className="size-3" />
                <span>Search Queries Executed</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {queries.map((q, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-1 text-[11px] font-mono border border-border/40 text-foreground/90"
                  >
                    <span className="text-muted-foreground">#</span> {q}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Sources Discovered */}
          {sources.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Globe className="size-3" />
                <span>Cited Sources</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sources.map((s, idx) => {
                  const domain =
                    s.domain ||
                    (() => {
                      try {
                        return new URL(s.url).hostname.replace(/^www\./, '');
                      } catch {
                        return 'source';
                      }
                    })();
                  return (
                    <a
                      key={idx}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex flex-col justify-between rounded-lg border border-border/40 bg-background/80 p-2 hover:border-primary/50 hover:bg-muted/30 transition-all text-left"
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground truncate">
                          <img
                            src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
                            alt=""
                            className="size-3 rounded-sm opacity-80 group-hover:opacity-100"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          {domain}
                        </span>
                        <ExternalLink className="size-2.5 text-muted-foreground group-hover:text-primary shrink-0" />
                      </div>
                      <div className="text-[11px] font-medium text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                        {s.title}
                      </div>
                      {s.snippet && (
                        <p className="mt-0.5 text-[10px] text-muted-foreground line-clamp-2">
                          {s.snippet}
                        </p>
                      )}
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reasoning / Thought Text */}
          {reasoning && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Zap className="size-3 text-amber-500" />
                <span>Reasoning Trace</span>
              </div>
              <div className="rounded-lg bg-background/60 p-2.5 border border-border/30 text-muted-foreground text-[11px] leading-relaxed">
                <MarkdownView content={reasoning} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
