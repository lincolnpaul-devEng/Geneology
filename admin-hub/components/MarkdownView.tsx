'use client';

import React from 'react';
import { HoverLinkPreview } from '@/components/ui/hover-link-preview';
import { WhatsAppLinkPreview } from '@/components/ui/WhatsAppLinkPreview';

/**
 * Extracts distinct HTTP(S) links from markdown text.
 */
export function extractLinksFromMarkdown(content: string): { url: string; title: string }[] {
  if (!content) return [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const rawUrlRegex = /(?<![(\[])(https?:\/\/[^\s<>)"]+)/g;
  const links: { url: string; title: string }[] = [];
  const seen = new Set<string>();

  for (const match of content.matchAll(linkRegex)) {
    const title = match[1];
    const url = match[2];
    if (!seen.has(url)) {
      seen.add(url);
      links.push({ url, title });
    }
  }

  for (const match of content.matchAll(rawUrlRegex)) {
    const url = match[1];
    if (!seen.has(url)) {
      seen.add(url);
      links.push({ url, title: url });
    }
  }

  return links;
}

/**
 * Parses inline markdown: bold, italic, bold-italic, inline-code, links, images, strikethrough.
 */
export function renderInlineMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];

  // Match: images, links, code, bold-italic, bold, italic, strikethrough
  const inlineRegex = /(!?\[[^\]]*\]\([^)]+\)|`[^`\n]+`|\*\*\*[^*\n]+\*\*\*|___[^_\n]+___|\*\*[^*\n]+\*\*|__[^_\n]+__|(?<!\*)\*(?!\*)([^*\n]+?)(?<!\*)\*(?!\*)|(?<!_)_(?!_)([^_\n]+?)(?<!_)_(?!_)|~~[^~\n]+~~)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  const matches = [...text.matchAll(inlineRegex)];

  for (let idx = 0; idx < matches.length; idx++) {
    const match = matches[idx];
    const matchText = match[0];
    const matchIndex = match.index ?? 0;

    if (matchIndex > lastIndex) {
      nodes.push(text.slice(lastIndex, matchIndex));
    }

    const key = `inline-${matchIndex}-${idx}`;

    if (matchText.startsWith('![')) {
      // Image: ![alt](url)
      const m = matchText.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (m) {
        const alt = m[1] || 'image';
        const src = m[2];
        nodes.push(
          <span key={key} className="my-2 block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="max-h-64 rounded-md border border-[var(--g-line,#333)] object-contain shadow-sm"
              loading="lazy"
            />
          </span>,
        );
      } else {
        nodes.push(matchText);
      }
    } else if (matchText.startsWith('[')) {
      // Link: [text](url) with smooth hover preview
      const m = matchText.match(/^\[([^\]]*)\]\(([^)]+)\)$/);
      if (m) {
        nodes.push(
          <HoverLinkPreview
            key={key}
            href={m[2]}
            className="text-[var(--g-accent,#60a5fa)] underline underline-offset-2 hover:opacity-80 transition-opacity font-medium cursor-pointer"
          >
            {m[1]}
          </HoverLinkPreview>,
        );
      } else {
        nodes.push(matchText);
      }
    } else if (matchText.startsWith('`')) {
      // Inline code: `code`
      nodes.push(
        <code
          key={key}
          className="rounded bg-[var(--g-card-2,#1e2024)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--g-ink,#e5e7eb)] border border-[var(--g-line,#2d3036)]"
        >
          {matchText.slice(1, -1)}
        </code>,
      );
    } else if (matchText.startsWith('***') || matchText.startsWith('___')) {
      // Bold + Italic: ***text***
      nodes.push(
        <strong key={key} className="font-semibold italic text-[var(--g-ink,#fff)]">
          {matchText.slice(3, -3)}
        </strong>,
      );
    } else if (matchText.startsWith('**') || matchText.startsWith('__')) {
      // Bold: **text**
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--g-ink,#fff)]">
          {matchText.slice(2, -2)}
        </strong>,
      );
    } else if (matchText.startsWith('*') || matchText.startsWith('_')) {
      // Italic: *text*
      nodes.push(
        <em key={key} className="italic">
          {matchText.slice(1, -1)}
        </em>,
      );
    } else if (matchText.startsWith('~~')) {
      // Strikethrough: ~~text~~
      nodes.push(
        <del key={key} className="line-through opacity-75">
          {matchText.slice(2, -2)}
        </del>,
      );
    } else {
      nodes.push(matchText);
    }

    lastIndex = matchIndex + matchText.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

type Block =
  | { type: 'code_block'; language?: string; code: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'unordered_list'; items: string[] }
  | { type: 'ordered_list'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block: ```[lang]
    if (line.trim().startsWith('```')) {
      const language = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i++;
      }
      blocks.push({ type: 'code_block', language: language || undefined, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule: ---, ***, ___
    if (/^(\s*[-*_]\s*){3,}$/.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Headings: # .. ######
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Blockquote: > text
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list: - item, * item, + item
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'unordered_list', items });
      continue;
    }

    // Ordered list: 1. item, 2. item
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'ordered_list', items });
      continue;
    }

    // Table: starts with | and next line has |---
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^\s*\|?\s*[-:]+[-| :]*\|?\s*$/.test(lines[i + 1])) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(lines[i]);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('>') &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^(\s*[-*_]\s*){3,}$/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
  }

  return blocks;
}

export function MarkdownView({
  content,
  className,
  showLinkPreviews = true,
}: {
  content: string;
  className?: string;
  showLinkPreviews?: boolean;
}) {
  if (!content) return null;
  const blocks = parseBlocks(content);
  const previewLinks = showLinkPreviews ? extractLinksFromMarkdown(content) : [];

  return (
    <div className={`space-y-2 text-[13px] leading-relaxed break-words ${className ?? ''}`}>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            const children = renderInlineMarkdown(block.text);
            switch (block.level) {
              case 1:
                return (
                  <h1 key={idx} className="text-base font-semibold text-[var(--g-ink,#fff)] my-2">
                    {children}
                  </h1>
                );
              case 2:
                return (
                  <h2 key={idx} className="text-sm font-semibold text-[var(--g-ink,#fff)] my-1.5">
                    {children}
                  </h2>
                );
              default:
                return (
                  <h3 key={idx} className="text-xs font-semibold uppercase tracking-wider text-[var(--g-ink,#fff)] my-1">
                    {children}
                  </h3>
                );
            }
          }
          case 'paragraph': {
            return (
              <p key={idx} className="my-1 whitespace-pre-wrap">
                {renderInlineMarkdown(block.text)}
              </p>
            );
          }
          case 'unordered_list': {
            return (
              <ul key={idx} className="list-disc pl-5 my-1.5 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="leading-snug">
                    {renderInlineMarkdown(item)}
                  </li>
                ))}
              </ul>
            );
          }
          case 'ordered_list': {
            return (
              <ol key={idx} className="list-decimal pl-5 my-1.5 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="leading-snug">
                    {renderInlineMarkdown(item)}
                  </li>
                ))}
              </ol>
            );
          }
          case 'code_block': {
            return (
              <div key={idx} className="my-2 overflow-hidden rounded-md border border-[var(--g-line,#2d3036)] bg-[var(--g-card-2,#17181c)]">
                {block.language && (
                  <div className="flex items-center justify-between border-b border-[var(--g-line,#2d3036)] px-3 py-1 text-[11px] font-mono text-[var(--g-muted,#9ca3af)]">
                    <span>{block.language}</span>
                  </div>
                )}
                <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-[var(--g-ink,#e5e7eb)]">
                  <code>{block.code}</code>
                </pre>
              </div>
            );
          }
          case 'blockquote': {
            return (
              <blockquote
                key={idx}
                className="my-2 border-l-2 border-[var(--g-accent,#60a5fa)] pl-3 text-[var(--g-muted,#9ca3af)] italic"
              >
                {block.lines.map((l, lIdx) => (
                  <p key={lIdx}>{renderInlineMarkdown(l)}</p>
                ))}
              </blockquote>
            );
          }
          case 'table': {
            return (
              <div key={idx} className="my-2 overflow-x-auto">
                <table className="w-full border-collapse border border-[var(--g-line,#2d3036)] text-xs">
                  <thead>
                    <tr className="bg-[var(--g-card-2,#1e2024)]">
                      {block.headers.map((h, hIdx) => (
                        <th key={hIdx} className="border border-[var(--g-line,#2d3036)] p-1.5 font-medium text-left text-[var(--g-ink,#fff)]">
                          {renderInlineMarkdown(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[var(--g-card-2,#1e2024)]/50">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="border border-[var(--g-line,#2d3036)] p-1.5">
                            {renderInlineMarkdown(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          case 'hr': {
            return <hr key={idx} className="my-3 border-[var(--g-line,#2d3036)]" />;
          }
          default:
            return null;
        }
      })}

      {/* WhatsApp-style rich link previews for website & video links */}
      {showLinkPreviews && previewLinks.length > 0 && (
        <div className="mt-3 space-y-2 pt-1 border-t border-[var(--g-line,#2d3036)]/40">
          {previewLinks.slice(0, 3).map((link, lIdx) => (
            <WhatsAppLinkPreview key={lIdx} url={link.url} title={link.title} />
          ))}
        </div>
      )}
    </div>
  );
}
