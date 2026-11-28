"use client";

import * as React from "react";
import { ExternalLink, Globe, Play, Search, Video } from "lucide-react";

export interface LinkMetadata {
  url: string;
  title: string;
  description?: string;
  domain: string;
  image?: string;
  isVideo?: boolean;
}

export function parseLinkMetadata(url: string, fallbackTitle?: string): LinkMetadata {
  try {
    const parsed = new URL(url);
    const domain = parsed.hostname.replace(/^www\./, "");

    // Google Search
    if (domain.includes("google.") && parsed.pathname.includes("/search")) {
      const q = parsed.searchParams.get("q") || "";
      const displayQuery = decodeURIComponent(q.replace(/\+/g, " "));
      return {
        url,
        title: fallbackTitle || `Google Search: ${displayQuery || "Web Query"}`,
        description: displayQuery
          ? `Explore live search results, discussions, and articles for "${displayQuery}" on Google.`
          : "Google Search results",
        domain: "google.com",
        image: "https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?auto=format&fit=crop&w=600&q=80",
        isVideo: false,
      };
    }

    // YouTube Video
    if (domain.includes("youtube.com") || domain.includes("youtu.be")) {
      let videoId = "";
      if (domain.includes("youtu.be")) {
        videoId = parsed.pathname.replace(/^\//, "");
      } else {
        videoId = parsed.searchParams.get("v") || "";
      }
      return {
        url,
        title: fallbackTitle || "YouTube Video",
        description: "Watch video stream on YouTube",
        domain: "youtube.com",
        image: videoId
          ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
          : "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=600&q=80",
        isVideo: true,
      };
    }

    // Twitter / X
    if (domain.includes("twitter.com") || domain.includes("x.com")) {
      return {
        url,
        title: fallbackTitle || "Post on X (Twitter)",
        description: "View social media discussion and trending updates",
        domain: domain,
        image: "https://images.unsplash.com/photo-1611605698335-8b1569810432?auto=format&fit=crop&w=600&q=80",
        isVideo: false,
      };
    }

    // Default Web link
    return {
      url,
      title: fallbackTitle || domain,
      description: `Visit ${domain} for articles, media, and resources.`,
      domain,
      image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80",
      isVideo: false,
    };
  } catch {
    return {
      url,
      title: fallbackTitle || url,
      description: url,
      domain: "web",
      image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=600&q=80",
      isVideo: false,
    };
  }
}

export interface WhatsAppLinkPreviewProps {
  url: string;
  title?: string;
  className?: string;
}

export function WhatsAppLinkPreview({ url, title, className = "" }: WhatsAppLinkPreviewProps) {
  const meta = parseLinkMetadata(url, title);

  return (
    <a
      href={meta.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group my-2 block overflow-hidden rounded-xl border border-slate-800 bg-slate-900/80 hover:bg-slate-800/80 hover:border-slate-700 transition-all shadow-sm max-w-md ${className}`}
    >
      {/* Top Media / Thumbnail Banner */}
      <div className="relative h-32 w-full overflow-hidden bg-slate-950">
        <img
          src={meta.image}
          alt={meta.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-90"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/20" />

        {/* Video Play Overlay */}
        {meta.isVideo && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-red-600/90 text-white shadow-lg backdrop-blur-sm group-hover:scale-110 group-hover:bg-red-500 transition-transform">
              <Play className="size-5 fill-current ml-0.5" />
            </div>
          </div>
        )}

        {/* Domain Badge */}
        <div className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-md">
          {meta.isVideo ? (
            <Video className="size-3 text-red-400" />
          ) : meta.domain.includes("google") ? (
            <Search className="size-3 text-blue-400" />
          ) : (
            <Globe className="size-3 text-emerald-400" />
          )}
          <span>{meta.domain}</span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-[12.5px] font-semibold text-slate-100 group-hover:text-blue-400 transition-colors line-clamp-1">
            {meta.title}
          </h4>
          <ExternalLink className="size-3.5 text-slate-400 group-hover:text-blue-400 shrink-0 mt-0.5" />
        </div>

        {meta.description && (
          <p className="mt-1 text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
            {meta.description}
          </p>
        )}

        <div className="mt-2 flex items-center text-[10px] text-slate-500 font-mono truncate">
          <span className="truncate">{meta.url}</span>
        </div>
      </div>
    </a>
  );
}
