import { getDb } from '@/lib/data';
import { getSql, pgConfigured } from '@/lib/db/pg';
import { corePgRepos } from '@/lib/db/pg/repos/core';
import { agentPgRepos } from '@/lib/db/pg/repos/agents';
import { agentOpsPgRepos } from '@/lib/db/pg/repos/agent-ops';
import { socialPgRepos } from '@/lib/db/pg/repos/social';
import { workflowsPgRepos } from '@/lib/db/pg/repos/workflows';
import { clientsPgRepos } from '@/lib/db/pg/repos/clients';
import { leadsPgRepos } from '@/lib/db/pg/repos/leads';
import { commsDigestsPgRepos } from '@/lib/db/pg/repos/comms-digest';
import { recordingsPgRepos } from '@/lib/db/pg/repos/recordings';
import { tradingPgRepos } from '@/lib/db/pg/repos/trading';
import { leadMagnetsPgRepos } from '@/lib/db/pg/repos/lead-magnets';
import { usageReadingsPgRepos } from '@/lib/db/pg/repos/usage';
import { labPgRepos } from '@/lib/db/pg/repos/lab';
import { shoppingPgRepos } from '@/lib/db/pg/repos/shopping';
import { funnelStore, type FunnelStore } from '@/lib/funnel-store';

/**
 * The migration seam (CLOUD_MIGRATION.md phase 2): consumers call these async
 * methods and don't care where the rows live. DATABASE_URL set → the cloud
 * store (Supabase Postgres, `founderos` schema); otherwise the local SQLite
 * store, wrapped to the same async surface. The backend flips with one env
 * var; no consumer changes.
 *
 * Type parity is enforced by the compiler: `PromisifyStore` maps the local
 * store's method shapes onto async ones, and each PG repo must satisfy it —
 * a PG port that drops or reshapes a method fails `tsc`, not production.
 *
 * Domain slices converted so far: funnel (lib/funnel-store.ts), core, agents,
 * agent-ops (cronRuns, deliverableDecisions). Demo/seeding code (lib/demo/*)
 * keeps writing the local store directly.
 *
 * `override` wraps an explicit local store instead of the process-wide one —
 * tests use it to get the same async surface over `openDb(':memory:')`.
 */
export type PromisifyValue<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => Promise<Awaited<R>>
  : T extends object ? { [K in keyof T]: PromisifyValue<T[K]> } : T;
type PromisifyStore<T> = { [K in keyof T]: PromisifyValue<T[K]> };

export type LocalStore = ReturnType<typeof getDb>;
type MigratedKeys =
  | 'departments' | 'tools' | 'roadmap' | 'metrics' | 'phases' | 'setupChecks' | 'brandDeals'
  | 'people' | 'sopTasks' | 'skills'
  | 'agents' | 'agentRuns' | 'agentMessages' | 'broadcasts' | 'agentTasks' | 'agentCrons' | 'contactTags'
  | 'cronRuns' | 'deliverableDecisions'
  | 'social' | 'emailList' | 'socialPosts'
  | 'workflows' | 'workflowVersions' | 'configVersions'
  | 'clientConfirmations' | 'clientWork'
  | 'leadOutreach'
  | 'commsDigests'
  | 'callRecordings'
  | 'trading'
  | 'leadMagnets'
  | 'usageReadings'
  | 'lab'
  | 'shopping';

export type DataStore = { funnel: FunnelStore } & { [K in MigratedKeys]: PromisifyStore<LocalStore[K]> } & {
  /** DB engine badge for status rows ("sqlite · WAL" locally, "postgres" in the cloud). */
  engineLabel(): Promise<string>;
};

function localStore(db: LocalStore): DataStore {
  // Promisify every method on the store, recursing into nested repo objects
  // (commsDigests.reads). apply(parent, …) keeps `this` alive for repos whose
  // methods read the sibling methods (agentTasks.update calls this.get).
  const wrapStore = (store: object): unknown =>
    Object.fromEntries(
      Object.entries(store).map(([name, value]) => {
        if (typeof value === 'function') {
          const fn = value as (...args: unknown[]) => unknown;
          return [name, async (...args: unknown[]) => fn.apply(store, args)];
        }
        if (value !== null && typeof value === 'object') return [name, wrapStore(value)];
        return [name, value];
      }),
    );
  const wrap = <T>(store: T) => wrapStore(store as object) as PromisifyStore<T>;
  return {
    funnel: funnelStore(),
    engineLabel: async () => `sqlite · ${db.journalMode().toUpperCase()}`,
    departments: wrap(db.departments),
    tools: wrap(db.tools),
    roadmap: wrap(db.roadmap),
    metrics: wrap(db.metrics),
    phases: wrap(db.phases),
    setupChecks: wrap(db.setupChecks),
    brandDeals: wrap(db.brandDeals),
    people: wrap(db.people),
    sopTasks: wrap(db.sopTasks),
    skills: wrap(db.skills),
    agents: wrap(db.agents),
    agentRuns: wrap(db.agentRuns),
    agentMessages: wrap(db.agentMessages),
    broadcasts: wrap(db.broadcasts),
    agentTasks: wrap(db.agentTasks),
    agentCrons: wrap(db.agentCrons),
    contactTags: wrap(db.contactTags),
    cronRuns: wrap(db.cronRuns),
    deliverableDecisions: wrap(db.deliverableDecisions),
    social: wrap(db.social),
    emailList: wrap(db.emailList),
    socialPosts: wrap(db.socialPosts),
    workflows: wrap(db.workflows),
    workflowVersions: wrap(db.workflowVersions),
    configVersions: wrap(db.configVersions),
    clientConfirmations: wrap(db.clientConfirmations),
    clientWork: wrap(db.clientWork),
    leadOutreach: wrap(db.leadOutreach),
    commsDigests: wrap(db.commsDigests),
    callRecordings: wrap(db.callRecordings),
    trading: wrap(db.trading),
    leadMagnets: wrap(db.leadMagnets),
    usageReadings: wrap(db.usageReadings),
    lab: wrap(db.lab),
    shopping: wrap(db.shopping),
  };
}

function cloudStore(): DataStore {
  const sql = getSql();
  const core = corePgRepos(sql);
  const agent = agentPgRepos(sql);
  const agentOps = agentOpsPgRepos(sql);
  const social = socialPgRepos(sql);
  const workflows = workflowsPgRepos(sql);
  const clients = clientsPgRepos(sql);
  const leads = leadsPgRepos(sql);
  const commsDigests = commsDigestsPgRepos(sql);
  const recordings = recordingsPgRepos(sql);
  const trading = tradingPgRepos(sql);
  const leadMagnets = leadMagnetsPgRepos(sql);
  const usageReadings = usageReadingsPgRepos(sql);
  const lab = labPgRepos(sql);
  const shopping = shoppingPgRepos(sql);
  return {
    funnel: funnelStore(),
    engineLabel: async () => 'postgres',
    ...core,
    ...agent,
    ...agentOps,
    ...social,
    ...workflows,
    ...clients,
    ...leads,
    ...commsDigests,
    ...recordings,
    ...trading,
    ...leadMagnets,
    ...usageReadings,
    ...lab,
    ...shopping,
  };
}

/** Force the local SQLite store even when DATABASE_URL is set (filming/demo fixtures stay on disk). */
export function dataStoreLocal(db: LocalStore = getDb()): DataStore {
  return localStore(db);
}

export function dataStore(override?: LocalStore): DataStore {
  return pgConfigured() && !override ? cloudStore() : localStore(override ?? getDb());
}
