import { describe, expect, test } from 'vitest';
import { buildPlacesQueryForLead, pinColorForLead } from '@/lib/clients-map';

describe('clients Google Map helpers', () => {
  test('buildPlacesQueryForLead resolves explicit address, Location notes, and clean company names', () => {
    expect(
      buildPlacesQueryForLead({
        name: 'Summit Dental Care Team',
        company: 'Summit Dental Care',
        address: 'Westlands, Nairobi, Kenya',
        problem: 'Website unreachable',
      }),
    ).toBe('Westlands, Nairobi, Kenya');

    expect(
      buildPlacesQueryForLead({
        name: 'Amina Hassan',
        company: 'Zuri Tech',
        problem: 'Job title: VP Ops · Location: Austin, TX · Country: USA',
      }),
    ).toBe('Zuri Tech, Austin, TX');

    expect(
      buildPlacesQueryForLead({
        name: 'Khaya AI',
        company: 'Khaya AI',
        problem: 'African AI company',
      }),
    ).toBe('Khaya AI');

    expect(
      buildPlacesQueryForLead({
        name: '728 bogus clinics closed in crackdown Team',
        company: '728 bogus clinics closed in crackdown',
        problem: 'Running ads',
      }),
    ).toBeNull();
  });

  test('pinColorForLead maps signed, Hot, Warm/pipeline, and default leads', () => {
    expect(pinColorForLead('signed', 'Hot')).toBe('#22c55e');
    expect(pinColorForLead('new', 'Hot')).toBe('#ef4444');
    expect(pinColorForLead('scheduled', 'New')).toBe('#f59e0b');
    expect(pinColorForLead('new', 'Warm')).toBe('#f59e0b');
    expect(pinColorForLead('new', 'Cold')).toBe('#3b82f6');
  });
});
