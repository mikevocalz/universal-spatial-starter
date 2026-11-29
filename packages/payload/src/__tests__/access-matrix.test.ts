// Every collection in the built config × every role × every operation.
// The expected table is written out by hand: a new collection or a changed
// rule fails here until the table says what it should be.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import type { Access, SanitizedCollectionConfig, SanitizedConfig } from 'payload';
import { ROLES, type Role } from '../access/roles.ts';
import { loadConfig } from './load-config.ts';

type Who = 'anonymous' | Role;
type Op = 'create' | 'read' | 'update' | 'delete';
/** What one access result means for the caller. */
type Grant = 'all' | 'none' | 'own' | 'published' | 'approved';

const WHO: readonly Who[] = ['anonymous', ...ROLES];
const OPS: readonly Op[] = ['create', 'read', 'update', 'delete'];
const USER_ID = 41;

/** Same grant for every caller. */
const every = (grant: Grant): Record<Who, Grant> => Object.fromEntries(WHO.map((who) => [who, grant])) as Record<Who, Grant>;
/** `all` for the listed roles, `fallback` for everyone else. */
const allFor = (roles: readonly Role[], fallback: Grant, anonymous: Grant = 'none'): Record<Who, Grant> => ({
  ...every(fallback),
  anonymous,
  ...Object.fromEntries(roles.map((role) => [role, 'all'])),
});
const adminOnly = allFor(['admin'], 'none');
const nobody = every('none');

/** Better Auth's generated collections: the plugin's default access (adapter/collections.js:396-401). */
const betterAuthDefault: Record<Op, Record<Who, Grant>> = { create: nobody, read: adminOnly, update: nobody, delete: adminOnly };

const EXPECTED: Record<string, Record<Op, Record<Who, Grant>>> = {
  users: {
    create: adminOnly,
    read: allFor(['admin', 'ops', 'sales-rep'], 'own'),
    update: allFor(['admin'], 'own'),
    delete: adminOnly,
  },
  media: {
    create: allFor(['admin', 'merchandiser', 'designer'], 'none'),
    read: every('all'),
    update: allFor(['admin', 'merchandiser', 'designer'], 'none'),
    delete: allFor(['admin', 'merchandiser'], 'none'),
  },
  bags: {
    create: adminOnly,
    read: allFor(['admin', 'ops', 'sales-rep'], 'own'),
    // Customers write through /bags/merge, which holds the per-customer lock.
    update: adminOnly,
    delete: adminOnly,
  },
  // Written only by the webhook processor and src/audit/log.ts through the
  // Local API. Read by admin and ops, the staff who run payments; immutable
  // for everyone else, admins included.
  'webhook-events': { create: nobody, read: allFor(['admin', 'ops'], 'none'), update: nobody, delete: nobody },
  'audit-logs': { create: nobody, read: allFor(['admin', 'ops'], 'none'), update: nobody, delete: nobody },
  // A customer's own projects; the Free cap is a beforeChange hook, tested
  // against Postgres. Designers and sales reps read them to help.
  'room-projects': {
    create: allFor([...ROLES], 'none'),
    read: allFor(['admin', 'designer', 'sales-rep'], 'own'),
    update: allFor(['admin'], 'own'),
    delete: allFor(['admin'], 'own'),
  },
  // Display configuration for the paywall: public to read, admin to change.
  'membership-plans': { create: adminOnly, read: every('all'), update: adminOnly, delete: adminOnly },
  // Written by the RevenueCat sync through the Local API; owners read their
  // own rows, admin and ops all; only admins edit.
  'subscription-projections': { create: adminOnly, read: allFor(['admin', 'ops'], 'own'), update: adminOnly, delete: adminOnly },
  entitlements: { create: adminOnly, read: allFor(['admin', 'ops'], 'own'), update: adminOnly, delete: adminOnly },
  // The user's own choice: they create (always for themselves, by hook),
  // read, change and delete their row.
  'analytics-consent': {
    create: allFor([...ROLES], 'none'),
    read: allFor(['admin', 'ops'], 'own'),
    update: allFor(['admin'], 'own'),
    delete: allFor(['admin'], 'own'),
  },
  // W5 storefront content. Staff read drafts; everyone else reads what is published.
  pages: {
    create: allFor(['admin', 'merchandiser'], 'none'),
    read: allFor(['sales-rep', 'designer', 'merchandiser', 'ops', 'admin'], 'published', 'published'),
    update: allFor(['admin', 'merchandiser'], 'none'),
    delete: adminOnly,
  },
  products: {
    create: allFor(['admin', 'merchandiser'], 'none'),
    read: allFor(['sales-rep', 'designer', 'merchandiser', 'ops', 'admin'], 'published', 'published'),
    update: allFor(['admin', 'merchandiser'], 'none'),
    delete: adminOnly,
  },
  materials: {
    create: allFor(['admin', 'merchandiser', 'designer'], 'none'),
    read: every('all'),
    update: allFor(['admin', 'merchandiser', 'designer'], 'none'),
    delete: adminOnly,
  },
  // Customers see approved models only; designers build and replace them.
  'spatial-models': {
    create: allFor(['admin', 'merchandiser', 'designer'], 'none'),
    read: allFor(['sales-rep', 'designer', 'merchandiser', 'ops', 'admin'], 'approved', 'approved'),
    update: allFor(['admin', 'merchandiser', 'designer'], 'none'),
    delete: allFor(['admin', 'merchandiser'], 'none'),
  },
  sessions: betterAuthDefault,
  accounts: betterAuthDefault,
  verifications: betterAuthDefault,
  passkeys: betterAuthDefault,
  // Read-only to admins: deleting a factor while users.twoFactorEnabled
  // stays on would lock the account out (auth/collections.ts).
  twoFactors: { create: nobody, read: adminOnly, update: nobody, delete: nobody },
  jwks: betterAuthDefault,
  rateLimits: betterAuthDefault,
  // Payload's own collections. Preferences belong to their user; the
  // migrations log and document locks follow Payload's defaults.
  'payload-jobs': { create: nobody, read: nobody, update: nobody, delete: nobody },
  'payload-kv': { create: nobody, read: nobody, update: nobody, delete: nobody },
  'payload-locked-documents': { create: allFor([], 'all', 'none'), read: allFor([], 'all', 'none'), update: allFor([], 'all', 'none'), delete: allFor([], 'all', 'none') },
  'payload-preferences': { create: allFor([], 'all', 'none'), read: allFor([], 'own', 'none'), update: allFor([], 'own', 'none'), delete: allFor([], 'own', 'none') },
  'payload-migrations': { create: allFor([], 'all', 'none'), read: allFor([], 'all', 'none'), update: allFor([], 'all', 'none'), delete: allFor([], 'all', 'none') },
};

function userFor(who: Who): Record<string, unknown> | null {
  return who === 'anonymous' ? null : { id: USER_ID, role: who, email: `${who}@example.com`, collection: 'users' };
}

/**
 * The query that means "only the caller's own documents", per collection.
 * A query that scopes on the wrong field (a bag filtered by `id`, a user by
 * `customer`) is not "own" and fails the test.
 */
const OWN_QUERY: Readonly<Record<string, unknown>> = {
  users: { id: { equals: USER_ID } },
  bags: { customer: { equals: USER_ID } },
  'room-projects': { owner: { equals: USER_ID } },
  'subscription-projections': { user: { equals: USER_ID } },
  entitlements: { user: { equals: USER_ID } },
  'analytics-consent': { user: { equals: USER_ID } },
  'payload-preferences': { and: [{ 'user.value': { equals: USER_ID } }, { 'user.relationTo': { equals: 'users' } }] },
};

/** Reads an access result as a grant. A query must be the one {@link OWN_QUERY} names. */
function grantOf(result: unknown, slug: string, op: Op, who: Who): Grant {
  if (result === true) return 'all';
  if (result === false || result === undefined || result === null) return 'none';
  const query = JSON.stringify(result);
  if (slug in OWN_QUERY && query === JSON.stringify(OWN_QUERY[slug])) return 'own';
  if (query === JSON.stringify({ _status: { equals: 'published' } })) return 'published';
  if (query === JSON.stringify({ status: { equals: 'approved' } })) return 'approved';
  throw new Error(`${slug}.${op} for ${who} returned a query this test does not know: ${query}`);
}

async function grant(collection: SanitizedCollectionConfig, op: Op, who: Who, payload: unknown): Promise<Grant> {
  const access = collection.access[op] as Access | undefined;
  if (access === undefined) return 'none';
  const req = { user: userFor(who), payload, context: {}, headers: new Headers() };
  return grantOf(await access({ req } as never), collection.slug, op, who);
}

describe('access matrix', () => {
  let config: SanitizedConfig;
  before(async () => {
    config = await loadConfig();
  });

  it('lists every collection in the built config', () => {
    assert.deepEqual(config.collections.map((c) => c.slug).sort(), Object.keys(EXPECTED).sort());
  });

  for (const [slug, ops] of Object.entries(EXPECTED)) {
    for (const op of OPS) {
      it(`${slug}.${op}`, async () => {
        const collection = config.collections.find((c) => c.slug === slug);
        assert.ok(collection, `${slug} is not in the config`);
        const actual: Record<string, Grant> = {};
        for (const who of WHO) actual[who] = await grant(collection, op, who, { config, logger: console });
        assert.deepEqual(actual, ops[op]);
      });
    }
  }

  it('keeps version history of drafted collections to staff', async () => {
    const staffOnly = { anonymous: 'none', customer: 'none', 'sales-rep': 'all', designer: 'all', merchandiser: 'all', ops: 'all', admin: 'all' };
    const drafted = config.collections.filter((c) => c.versions && typeof c.versions === 'object' && c.versions.drafts);
    assert.deepEqual(drafted.map((c) => c.slug).sort(), ['pages', 'products']);
    for (const collection of drafted) {
      const readVersions = collection.access.readVersions as Access;
      const actual: Record<string, Grant> = {};
      for (const who of WHO) actual[who] = grantOf(await readVersions({ req: { user: userFor(who), payload: { config }, context: {}, headers: new Headers() } } as never), collection.slug, 'read', who);
      assert.deepEqual(actual, staffOnly, collection.slug);
    }
  });

  it('opens the admin for staff roles only', async () => {
    const users = config.collections.find((c) => c.slug === 'users')!;
    const admin = users.access.admin as ((args: { req: unknown }) => boolean | Promise<boolean>) | undefined;
    assert.ok(admin);
    const actual = Object.fromEntries(await Promise.all(WHO.map(async (who) => [who, await admin({ req: { user: userFor(who), payload: { config } } })])));
    assert.deepEqual(actual, {
      anonymous: false,
      customer: false,
      'sales-rep': true,
      designer: true,
      merchandiser: true,
      ops: true,
      admin: true,
    });
  });

  it('keeps the role field admin-only for create and update', async () => {
    const users = config.collections.find((c) => c.slug === 'users')!;
    const role = users.flattenedFields.find((f) => f.name === 'role');
    assert.ok(role && 'access' in role && role.access);
    for (const who of WHO) {
      const req = { user: userFor(who) };
      assert.equal(await role.access.create?.({ req } as never), who === 'admin', `create as ${who}`);
      assert.equal(await role.access.update?.({ req } as never), who === 'admin', `update as ${who}`);
    }
  });

  it('keeps stripeCustomerId out of every REST write, and readable by its owner, admin and ops only', async () => {
    const users = config.collections.find((c) => c.slug === 'users')!;
    const field = users.flattenedFields.find((f) => f.name === 'stripeCustomerId');
    assert.ok(field && 'access' in field && field.access);
    for (const who of WHO) {
      const req = { user: userFor(who) };
      assert.equal(await field.access.create?.({ req } as never), false, `create as ${who}`);
      assert.equal(await field.access.update?.({ req } as never), false, `update as ${who}`);
      const own: unknown = await field.access.read?.({ req, doc: { id: USER_ID } } as never);
      const other: unknown = await field.access.read?.({ req, doc: { id: USER_ID + 1 } } as never);
      assert.equal(own, who !== 'anonymous', `read own as ${who}`);
      assert.equal(other, who === 'admin' || who === 'ops', `read another's as ${who}`);
    }
  });

  it('keeps a bag from being handed to another customer', async () => {
    const bags = config.collections.find((c) => c.slug === 'bags')!;
    const customer = bags.flattenedFields.find((f) => f.name === 'customer');
    assert.ok(customer && 'access' in customer && customer.access);
    for (const who of WHO) {
      assert.equal(await customer.access.update?.({ req: { user: userFor(who) } } as never), who === 'admin', `update as ${who}`);
    }
  });
});
