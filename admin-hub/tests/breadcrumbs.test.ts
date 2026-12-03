import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { breadcrumbsFor, humanizeSegment } from '@/lib/nav';

const root = path.resolve(__dirname, '..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

describe('breadcrumbsFor', () => {
  it('returns just Home at root', () => {
    expect(breadcrumbsFor('/')).toEqual([{ label: 'Home', current: true }]);
  });

  it('maps grouped routes to Section › Page', () => {
    expect(breadcrumbsFor('/clients')).toEqual([
      { label: 'Revenue' },
      { label: 'Clients', current: true },
    ]);
    expect(breadcrumbsFor('/database')).toEqual([
      { label: 'Knowledge' },
      { label: 'Brain Files', current: true },
    ]);
    expect(breadcrumbsFor('/integrations')).toEqual([
      { label: 'System' },
      { label: 'Connections', current: true },
    ]);
  });

  it('links the Page crumb when nested sub-routes are present', () => {
    expect(breadcrumbsFor('/clients/acme-corp')).toEqual([
      { label: 'Revenue' },
      { label: 'Clients', href: '/clients' },
      { label: 'Acme corp', current: true },
    ]);
  });

  it('maps /org from NAV_EXTRA to Workforce › Org Chart', () => {
    expect(breadcrumbsFor('/org')).toEqual([
      { label: 'Workforce' },
      { label: 'Org Chart', current: true },
    ]);
  });

  it('maps command-level routes and /comms alias to Home › Comms', () => {
    expect(breadcrumbsFor('/inbox')).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Comms', current: true },
    ]);
    expect(breadcrumbsFor('/comms')).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Comms', current: true },
    ]);
  });

  it('formats unknown segments into calm sentence case', () => {
    expect(humanizeSegment('lead-magnets')).toBe('Lead magnets');
    expect(breadcrumbsFor('/custom-view/detail_item')).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Custom view', href: '/custom-view' },
      { label: 'Detail item', current: true },
    ]);
  });
});

describe('Unslopped breadcrumb UI', () => {
  it('Topbar renders a semantic Breadcrumb nav without font-mono or lowercase brand prefix', () => {
    const src = read('components/Topbar.tsx');
    expect(src).toContain('aria-label="Breadcrumb"');
    expect(src).not.toMatch(/font-mono/);
    expect(src).not.toContain('BRAND.name.toLowerCase()');
    expect(src).not.toContain('SEGMENT_LABELS');
  });

  it('InboxWorkspace uses Comms instead of lowercase brand/inbox path', () => {
    const src = read('components/inbox/InboxWorkspace.tsx');
    expect(src).toContain('aria-label="Inbox breadcrumb"');
    expect(src).toContain('Comms');
    expect(src).not.toContain('BRAND.name.toLowerCase()');
  });
});
