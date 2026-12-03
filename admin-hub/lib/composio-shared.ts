/**
 * Map of admin-hub integration slugs → Composio toolkit slugs.
 * Kept client-safe (no @composio/core or Node imports) so UI components
 * and catalogs can import it freely without triggering webpack bundler errors.
 */
export const COMPOSIO_TOOLKIT_MAP: Record<string, string> = {
  // Communication
  slack: 'slack',
  gmail: 'gmail',
  discord: 'discord',
  zoom: 'zoom',

  // Productivity
  notion: 'notion',
  airtable: 'airtable',
  googlesheets: 'googlesheets',
  googledocs: 'googledocs',
  clickup: 'clickup',
  trello: 'trello',

  // CRM & Sales
  hubspot: 'hubspot',
  salesforce: 'salesforce',
  attio: 'attio',
  zendesk: 'zendesk',
  intercom: 'intercom',

  // Developer
  github: 'github',
  linear: 'linear',
  jira: 'jira',

  // Storage
  googledrive: 'googledrive',
  dropbox: 'dropbox',
  onedrive: 'onedrive',

  // Creative
  figma: 'figma',

  // Finance
  stripe: 'stripe',

  // Scheduling
  calendly: 'calendly',
  googlecalendar: 'googlecalendar',
  'google-calendar': 'googlecalendar',
};

/**
 * Returns the Composio toolkit slug for an admin-hub integration slug, or null
 * if no mapping exists (the integration uses key-paste or local setup instead).
 */
export function composioToolkitFor(slug: string): string | null {
  return COMPOSIO_TOOLKIT_MAP[slug] ?? null;
}
