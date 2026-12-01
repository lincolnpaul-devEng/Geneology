import { describe, expect, test } from 'vitest';
import { LEADS_CSV_TEMPLATE, parseCsvRows, parseLeadsCsv } from '@/lib/leads-csv';

describe('leads CSV parser', () => {
  test('parses BOM, CRLF, quoted commas, and escaped quotes cleanly', () => {
    const csv =
      '\uFEFFclient_name,client_email,company_name,problem_statement\r\n' +
      '"Sarah ""SJ"" Jenkins","SARAH@AcmeLabs.com","Acme, Inc.","Needs CRM, triage & ""fast"" onboarding"\r\n';

    const rows = parseCsvRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual([
      'Sarah "SJ" Jenkins',
      'SARAH@AcmeLabs.com',
      'Acme, Inc.',
      'Needs CRM, triage & "fast" onboarding',
    ]);

    const parsed = parseLeadsCsv(csv);
    expect(parsed.leads).toHaveLength(1);
    expect(parsed.skipped).toHaveLength(0);
    expect(parsed.leads[0]).toMatchObject({
      client_name: 'Sarah "SJ" Jenkins',
      client_email: 'sarah@acmelabs.com',
      company_name: 'Acme, Inc.',
      problem_statement: 'Needs CRM, triage & "fast" onboarding',
      status: 'new',
    });
  });

  test('maps flexible column aliases including split First/Last Name', () => {
    const csv = [
      'First Name,Last Name,Email Address,Organization,Mobile,Notes,Stage',
      'Daniel,Okafor,daniel@northstar.io,Northstar Systems,+254712345678,Interested in Q1 sprint,Proposal Sent',
      ',,founder@solo.dev,Solo Studio,,Email and company only,',
      ',,jane.doe@example.com,,,,',
    ].join('\n');

    const parsed = parseLeadsCsv(csv);
    expect(parsed.leads).toHaveLength(3);
    expect(parsed.leads[0]).toMatchObject({
      client_name: 'Daniel Okafor',
      client_email: 'daniel@northstar.io',
      company_name: 'Northstar Systems',
      phone: '+254712345678',
      problem_statement: 'Interested in Q1 sprint',
      status: 'proposal_sent',
    });
    expect(parsed.leads[1].client_name).toBe('Solo Studio');
    expect(parsed.leads[2].client_name).toBe('Jane Doe');
  });

  test('reports invalid/missing emails with row numbers and deduplicates in-file emails', () => {
    const csv = [
      'name,email,company',
      'Alice,alice@acme.com,Acme',
      'Bad Email,not-an-email,BadCo',
      'Missing Email,,EmptyCo',
      'Alice Duplicate,ALICE@acme.com,Acme',
    ].join('\n');

    const parsed = parseLeadsCsv(csv);
    expect(parsed.leads).toHaveLength(1);
    expect(parsed.leads[0].client_email).toBe('alice@acme.com');
    expect(parsed.duplicateEmailsInFile).toBe(1);
    expect(parsed.skipped).toEqual([
      { row: 3, reason: 'Invalid email "not-an-email"' },
      { row: 4, reason: 'Missing email address' },
    ]);
  });

  test('supports semicolon-delimited CSV exports and parses sample template cleanly', () => {
    const semiCsv = 'Name;Email;Company;Phone\nAmina;amina@example.org;Zuri Tech;+254700111222\n';
    const parsedSemi = parseLeadsCsv(semiCsv);
    expect(parsedSemi.leads).toHaveLength(1);
    expect(parsedSemi.leads[0]).toMatchObject({
      client_name: 'Amina',
      client_email: 'amina@example.org',
      company_name: 'Zuri Tech',
      phone: '+254700111222',
    });

    const parsedTemplate = parseLeadsCsv(LEADS_CSV_TEMPLATE);
    expect(parsedTemplate.leads).toHaveLength(2);
    expect(parsedTemplate.skipped).toHaveLength(0);
  });
});
