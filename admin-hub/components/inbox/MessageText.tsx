'use client';

import { Fragment } from 'react';
import { ExternalLink } from 'lucide-react';
import { cleanEmailBody, splitQuotedEmail, tokenizeMessageText } from '@/lib/email-format';

function renderSegments(text: string) {
  const segments = tokenizeMessageText(text);
  return segments.map((seg, idx) => {
    if (seg.kind === 'text') {
      return <Fragment key={idx}>{seg.value}</Fragment>;
    }
    return (
      <a
        key={idx}
        href={seg.href}
        target="_blank"
        rel="noopener noreferrer"
        title={seg.host || seg.href}
        className={seg.isTracking ? 'msg-link msg-link-chip' : 'msg-link'}
      >
        <span>{seg.label}</span>
        <ExternalLink size={11} strokeWidth={1.75} className="msg-link-ic" aria-hidden />
      </a>
    );
  });
}

/**
 * Renders an email or chat message with Gmail-style shortened clickable links,
 * cleaned tracking-URL blocks, and collapsible quoted reply history.
 */
export function MessageText({ text }: { text: string }) {
  const cleaned = cleanEmailBody(text);
  const { main, quoted } = splitQuotedEmail(cleaned);

  return (
    <div className="msg-body">
      <div className="msg-main">{renderSegments(main)}</div>
      {quoted && (
        <details className="msg-quoted">
          <summary className="msg-quoted-toggle">Show quoted text</summary>
          <div className="msg-quoted-body">{renderSegments(quoted)}</div>
        </details>
      )}
    </div>
  );
}
