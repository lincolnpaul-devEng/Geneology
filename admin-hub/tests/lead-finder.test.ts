import { afterEach, describe, expect, test } from 'vitest';
import {
  extractContactsAndSignals,
  validatePublicLeadUrl,
} from '@/lib/lead-finder/audit';
import {
  scoreCandidatesWithAI,
  type DiscoveredLeadCandidate,
} from '@/lib/lead-finder/engine';
import {
  dedupeProspectSeeds,
  isAggregatorDomain,
  normalizeDomain,
  type RawProspectSeed,
} from '@/lib/lead-finder/providers';

describe('autonomous lead finder & site auditor', () => {
  const prevLlm = process.env.LLM_PROVIDER;

  afterEach(() => {
    if (prevLlm === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = prevLlm;
  });

  test('extracts valid business emails, phone, WhatsApp, LinkedIn, and pain signals while filtering junk', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Glow MedSpa Austin</title>
          <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
          <script>gtag('config', 'G-12345');</script>
        </head>
        <body>
          <img src="/logo@2x.png" />
          <a href="mailto:noreply@glowmedspa.com">No Reply</a>
          <a href="mailto:hello@sentry.io">Sentry</a>
          <a href="mailto:bookings@glowmedspa.com">Bookings</a>
          <a href="tel:+1 512 555 0199">Call us</a>
          <a href="https://wa.me/15125550199">WhatsApp</a>
          <a href="https://www.linkedin.com/company/glow-medspa">LinkedIn</a>
          <a href="/contact">Contact Us</a>
          <script src="/wp-content/themes/medspa/app.js"></script>
        </body>
      </html>
    `;

    const extracted = extractContactsAndSignals(html, 'https://glowmedspa.com', 3200);
    expect(extracted.emails).toEqual(['bookings@glowmedspa.com']);
    expect(extracted.phones[0]).toBe('+1 512 555 0199');
    expect(extracted.whatsappUrl).toBe('https://wa.me/15125550199');
    expect(extracted.linkedinUrl).toBe('https://www.linkedin.com/company/glow-medspa');
    expect(extracted.techStack).toContain('WordPress');
    expect(extracted.adSignals).toContain('Meta Pixel');
    expect(extracted.adSignals).toContain('Google Ads / GTM');
    expect(extracted.bookingTools).toEqual([]);
    expect(extracted.painSignals).toEqual([
      'Running paid ad/GTM pixels with no automated booking or chat widget detected',
      'Slow homepage load (3.2s)',
      'Missing mobile viewport meta tag',
      'WordPress site with no instant scheduling or live lead capture',
    ]);
    expect(extracted.subpageUrls).toEqual(['https://glowmedspa.com/contact']);
  });

  test('validatePublicLeadUrl enforces SSRF protections', () => {
    expect(validatePublicLeadUrl('https://acme.com/pricing')).toBe('https://acme.com/pricing');
    expect(validatePublicLeadUrl('http://localhost:3000')).toBeNull();
    expect(validatePublicLeadUrl('http://127.0.0.1/admin')).toBeNull();
    expect(validatePublicLeadUrl('http://169.254.169.254/latest/meta-data')).toBeNull();
    expect(validatePublicLeadUrl('http://192.168.1.10')).toBeNull();
    expect(validatePublicLeadUrl('ftp://acme.com/leads.csv')).toBeNull();
  });

  test('dedupeProspectSeeds merges duplicate domains and flags aggregator directories', () => {
    expect(isAggregatorDomain('www.linkedin.com')).toBe(true);
    expect(isAggregatorDomain('sub.yelp.com')).toBe(true);
    expect(isAggregatorDomain('zuritech.co')).toBe(false);
    expect(normalizeDomain('https://www.ZuriTech.co/about')).toBe('zuritech.co');

    const seeds: RawProspectSeed[] = [
      {
        companyName: 'Zuri Tech',
        website: 'https://zuritech.co',
        domain: 'zuritech.co',
        phone: null,
        address: null,
        latitude: null,
        longitude: null,
        rating: null,
        reviewCount: null,
        category: null,
        snippet: 'Exa snippet',
        source: 'exa',
      },
      {
        companyName: 'Zuri Tech Ltd',
        website: 'https://zuritech.co',
        domain: 'zuritech.co',
        phone: '+254 712 000 111',
        address: 'Nairobi, Kenya',
        latitude: -1.2921,
        longitude: 36.8219,
        rating: 4.8,
        reviewCount: 42,
        category: 'Software',
        snippet: null,
        source: 'google_places',
      },
    ];

    const deduped = dedupeProspectSeeds(seeds, 10);
    expect(deduped).toHaveLength(1);
    expect(deduped[0]).toMatchObject({
      companyName: 'Zuri Tech',
      phone: '+254 712 000 111',
      address: 'Nairobi, Kenya',
      rating: 4.8,
      reviewCount: 42,
      snippet: 'Exa snippet',
    });
  });

  test('scoreCandidatesWithAI scores deterministically under LLM_PROVIDER=stub', async () => {
    process.env.LLM_PROVIDER = 'stub';
    const candidate: DiscoveredLeadCandidate = {
      id: 'disc-1',
      companyName: 'Glow MedSpa',
      contactName: 'Glow MedSpa Team',
      email: 'bookings@glowmedspa.com',
      emailStatus: 'verified_mx',
      phone: '+1 512 555 0199',
      website: 'https://glowmedspa.com',
      domain: 'glowmedspa.com',
      linkedinUrl: null,
      address: 'Austin, TX',
      latitude: 30.2672,
      longitude: -97.7431,
      category: 'Med Spa',
      rating: 4.7,
      reviewCount: 38,
      source: 'serper_places',
      techStack: ['WordPress'],
      adSignals: ['Meta Pixel'],
      bookingTools: [],
      painSignals: ['Running paid ad/GTM pixels with no automated booking or chat widget detected'],
      loadMs: 3100,
      aiScore: 0,
      priority: 'Cold',
      problemStatement: 'Observed Meta Pixel with no booking flow',
      goals: null,
      contributingFactors: [],
      alreadyInCrm: false,
    };

    const scored = await scoreCandidatesWithAI([candidate], 'Med spas running ads');
    expect(scored[0].aiScore).toBeGreaterThanOrEqual(72);
    expect(scored[0].priority).toBe('Hot');
    expect(scored[0].contributingFactors).toContain('MX-verified business email found');
  });
});
