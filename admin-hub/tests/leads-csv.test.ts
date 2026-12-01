import { afterEach, describe, expect, test } from 'vitest';
import { planLeadCsvMappingWithAI } from '@/lib/leads-ai-mapper';
import {
  buildHeuristicMappingPlan,
  LEADS_CSV_TEMPLATE,
  parseCsvRows,
  parseLeadsCsv,
  sanitizeMappingPlan,
} from '@/lib/leads-csv';

describe('leads CSV parser & smart mapper', () => {
  const prevLlm = process.env.LLM_PROVIDER;

  afterEach(() => {
    if (prevLlm === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = prevLlm;
  });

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
    expect(parsed.headerOnly).toBe(false);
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

  test('detects header-only CSV (contacted-leads-78069.csv format)', () => {
    const headerOnly =
      'Name,First name,Last name,Job title,LinkedIn,Email,Company,Domain,Company size,Country,Campaign,Emails sent,First email at,Last email at,Status,Replied,Bounced,Unsubscribed,Last reply at,Last reply\r\n';
    const parsed = parseLeadsCsv(headerOnly);
    expect(parsed.headerOnly).toBe(true);
    expect(parsed.leads).toHaveLength(0);
    expect(parsed.detectedColumns).toHaveLength(20);
  });

  test('maps populated outreach CSV while leaving uncaptured fields null', () => {
    const outreachCsv = [
      'Name,First name,Last name,Job title,LinkedIn,Email,Company,Domain,Company size,Country,Campaign,Emails sent,First email at,Last email at,Status,Replied,Bounced,Unsubscribed,Last reply at,Last reply',
      'Amina Hassan,Amina,Hassan,VP Ops,https://linkedin.com/in/amina,amina@zuritech.co,Zuri Tech,zuritech.co,51-200,Kenya,Q4 Outbound,2,2026-11-20,2026-11-25,Replied,true,false,false,2026-11-26,"Interested in a pilot next month"',
    ].join('\n');

    const parsed = parseLeadsCsv(outreachCsv);
    expect(parsed.headerOnly).toBe(false);
    expect(parsed.leads).toHaveLength(1);
    const lead = parsed.leads[0];
    expect(lead.client_name).toBe('Amina Hassan');
    expect(lead.client_email).toBe('amina@zuritech.co');
    expect(lead.company_name).toBe('Zuri Tech');
    expect(lead.status).toBe('negotiating');
    expect(lead.phone).toBeNull();
    expect(lead.budget_range).toBeNull();
    expect(lead.timeline).toBeNull();
    expect(lead.goals).toBeNull();
    expect(lead.problem_statement).toContain('Interested in a pilot next month');
    expect(lead.problem_statement).toContain('Job title: VP Ops');
    expect(lead.problem_statement).toContain('LinkedIn: https://linkedin.com/in/amina');
    expect(lead.problem_statement).toContain('Domain: zuritech.co');
    expect(lead.problem_statement).toContain('Company size: 51-200');
    expect(lead.problem_statement).toContain('Country: Kenya');
    expect(lead.problem_statement).toContain('Campaign: Q4 Outbound');
  });

  test('imports rows missing email when name or company exists, skips malformed emails & duplicates', () => {
    const csv = [
      'Name,Email,Company,Notes',
      'Alice,alice@acme.com,Acme,',
      'Bad Email,not-an-email,BadCo,',
      'No Email Lead,,NoMail Co,Met at conference',
      'Alice Duplicate,ALICE@acme.com,Acme,',
      ',,,Just a note without identifier',
    ].join('\n');

    const parsed = parseLeadsCsv(csv);
    expect(parsed.leads).toHaveLength(2);
    expect(parsed.leads[0].client_email).toBe('alice@acme.com');
    expect(parsed.leads[1]).toMatchObject({
      client_name: 'No Email Lead',
      client_email: '',
      company_name: 'NoMail Co',
      problem_statement: 'Met at conference',
    });
    expect(parsed.duplicateEmailsInFile).toBe(1);
    expect(parsed.skipped).toEqual([
      { row: 3, reason: 'Invalid email "not-an-email"' },
      { row: 6, reason: 'Missing lead name, company, email, and phone' },
    ]);
  });

  test('sanitizeMappingPlan drops hallucinated headers and deduplicates context_columns', () => {
    const headers = ['Full Name', 'Work Email', 'Job title', 'Country'];
    const fallback = buildHeuristicMappingPlan(headers);
    const cleaned = sanitizeMappingPlan(
      {
        client_name: 'full name',
        client_email: 'work email',
        company_name: 'Hallucinated Column',
        context_columns: ['Full Name', 'Job title', 'job title', 'Fake Col', 'Country'],
        status_map: {
          Hot: 'negotiating' as never,
          Invalid: 'made_up_status' as never,
        },
        source: 'ai',
      },
      headers,
      fallback,
    );

    expect(cleaned.client_name).toBe('Full Name');
    expect(cleaned.client_email).toBe('Work Email');
    expect(cleaned.company_name).toBeNull();
    expect(cleaned.context_columns).toEqual(['Job title', 'Country']);
    expect(cleaned.status_map).toEqual({ hot: 'negotiating' });
    expect(cleaned.source).toBe('ai');
  });

  test('planLeadCsvMappingWithAI returns heuristic plan cleanly under LLM_PROVIDER=stub', async () => {
    process.env.LLM_PROVIDER = 'stub';
    const plan = await planLeadCsvMappingWithAI(
      ['Name', 'Email', 'Company', 'Country'],
      [['Ada Lovelace', 'ada@analytical.io', 'Analytical Engine', 'UK']],
    );
    expect(plan.source).toBe('heuristic');
    expect(plan.client_name).toBe('Name');
    expect(plan.client_email).toBe('Email');
    expect(plan.company_name).toBe('Company');
    expect(plan.context_columns).toEqual(['Country']);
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
