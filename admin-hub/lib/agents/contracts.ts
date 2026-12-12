import { z } from 'zod';

/**
 * Shared tool-argument contracts. A vague schema ("a string") invites the model to
 * fill the gap with a guess ("John", "user123"); these state the exact shape and
 * give an example so a wrong value is rejected before a tool runs.
 */

/** A record id copied from a list tool, never a name. */
export const leadIdArg = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{3,64}$/, 'must be an id copied from listProspects (letters, digits, - or _; no spaces or names)')
  .describe('Record id copied from listProspects, e.g. "3f2a91c4-7b1e-4d0a-9c55-2e8f0a6b1d77". Never a person or company name.');

export const emailArg = z
  .string()
  .trim()
  .toLowerCase()
  .email('must be a valid email address')
  .describe('A valid email address, e.g. "info@khaya.ai"');

export const subjectArg = z.string().trim().min(1).max(200).describe('Subject line, under 200 characters');
export const bodyArg = z.string().trim().min(1).max(20_000).describe('Plain-text message body');
