import { describe, expect, test } from 'vitest';
import {
  cleanEmailBody,
  cleanEmailPreview,
  formatDisplayUrl,
  htmlToReadableEmailText,
  safeHttpHref,
  splitQuotedEmail,
  tokenizeMessageText,
} from '@/lib/email-format';

const SKOOL_RAW_EMAIL = `AI Automation Society

( https://link.skool.com/ls/click?upn=u001.wK6x93jhdVos-2F3TofGJCJqYIach7-2FtMhH3n-2Fh9qG9l0GnWL4PQOS-2FZ5VkS4LpRux6cLnt8iwWzMy60vV13NsmSkVAqQ6xINO84lL5vgJGcj25AcC730epr-2BJNkMe2b11hUGBGOEDRjk0X9uh69usMpBfU47CevKCj2xPbbrrAQbVlKyWmpBwUC5bK4S5yQnUp-2Bn7ZVR9P0XvxtrxvYbnxS12vq4bPvD9aAV4Fhfh1iBI-2B1TBx2dtzuTT4gPjAa40ZTN8_exampletoken1234567890 )

*************************
3 new notifications
*************************

         

 

CA
 


   (  )   (  )

 

AA
 


   (  )   (  )

View Group
( https://link.skool.com/ls/click?upn=u001.wK6x93jhdVos-2F3TofGJCJiV0Exb-2FxIwYWvb9fivXsA0S6tWSRfpfwtIdwNi6YGOoe-2FEcW-2FYyDEaZ34VwAymrDw_example2 )

Don't want daily notifications email for this group? Turn them off ( https://link.skool.com/ls/click?upn=u001.wK6x93jhdVos-2F3TofGJCJv2x-2FXYKi-2F266Yv7HF2lGr1OZCLxPij4-2FWs8rKob0y5y8qzEr-2FLBslh-2FLnmVt7Twb9kjbpXmCqBLvMRiNjNTMHYhyN28palYl2CRqEFPRplp_example3 )

Start your own s k o o l ( https://link.skool.com/ls/click?upn=u001.wK6x93jhdVos-2F3TofGJCJqYIach7-2FtMhH3n-2Fh9qG9l0GnWL4PQOS_example4 )`;

describe('email-format: Gmail-like link shortening & body cleanup', () => {
  test('cleans Skool notification plaintext with zero raw tracking URLs or empty parens visible', () => {
    const cleaned = cleanEmailBody(SKOOL_RAW_EMAIL);
    expect(cleaned).not.toContain('*************************');
    expect(cleaned).not.toContain('(  )');

    const secondPass = cleanEmailBody(cleaned);
    expect(secondPass).toBe(cleaned);

    const segments = tokenizeMessageText(cleaned);
    const links = segments.filter((s) => s.kind === 'link');
    const visibleText = segments.map((s) => (s.kind === 'text' ? s.value : s.label)).join('');

    expect(visibleText).not.toContain('upn=');
    expect(visibleText).not.toContain('https://');
    expect(visibleText).toContain("Don't want daily notifications email for this group? Turn them off");
    expect(links.map((l) => l.label)).toEqual([
      'AI Automation Society',
      'View Group',
      'Turn them off',
      'Start your own s k o o l',
    ]);
    for (const l of links) {
      expect(l.href.startsWith('https://link.skool.com/ls/click?upn=')).toBe(true);
    }
  });

  test('shortens bare tracking URLs to clean brand domain while keeping short URLs readable', () => {
    expect(
      formatDisplayUrl('https://link.skool.com/ls/click?upn=u001.very-long-tracking-token-abcdefghijklmnopqrstuvwxyz'),
    ).toEqual({
      label: 'skool.com',
      host: 'link.skool.com',
      isTracking: true,
    });

    expect(formatDisplayUrl('https://www.tedoraltd.com/pricing')).toEqual({
      label: 'tedoraltd.com/pricing',
      host: 'tedoraltd.com',
      isTracking: false,
    });

    const tokens = tokenizeMessageText('Check https://link.skool.com/ls/click?upn=u001.abcdef1234567890abcdef1234567890');
    expect(tokens).toEqual([
      { kind: 'text', value: 'Check ' },
      {
        kind: 'link',
        label: 'skool.com',
        href: 'https://link.skool.com/ls/click?upn=u001.abcdef1234567890abcdef1234567890',
        host: 'link.skool.com',
        isTracking: true,
      },
    ]);
  });

  test('htmlToReadableEmailText preserves anchor labels and strips tags without punctuation gaps', () => {
    const html =
      '<p>Hi!<br/>Are you free <b>Tuesday</b>? <a href="https://link.skool.com/ls/click?upn=abc12345678901234567890">View Group</a></p>';
    const text = htmlToReadableEmailText(html);
    expect(text).toBe('Hi!\nAre you free Tuesday? [View Group](https://link.skool.com/ls/click?upn=abc12345678901234567890)');
  });

  test('safeHttpHref rejects javascript: and data: URLs and cleanEmailPreview strips tracking parameters', () => {
    expect(safeHttpHref('javascript:alert(1)')).toBeNull();
    expect(safeHttpHref('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHttpHref('https://tedoraltd.com/demo.')).toBe('https://tedoraltd.com/demo');
    expect(
      cleanEmailPreview(
        'Open (https://link.skool.com/ls/click?upn=u001.verylongtrackingtoken1234567890) now',
      ),
    ).toBe('Open skool.com now');
  });

  test('splitQuotedEmail separates trailing Gmail quoted history', () => {
    const email = [
      'Tuesday at 10am works great for us.',
      '',
      'On Mon, Dec 1, 2026 at 9:00 AM Dara <dara@northwind.example> wrote:',
      '> Can we meet Tuesday morning?',
      '> Thanks!',
    ].join('\n');

    expect(splitQuotedEmail(email)).toEqual({
      main: 'Tuesday at 10am works great for us.',
      quoted:
        'On Mon, Dec 1, 2026 at 9:00 AM Dara <dara@northwind.example> wrote:\n> Can we meet Tuesday morning?\n> Thanks!',
    });
  });
});
