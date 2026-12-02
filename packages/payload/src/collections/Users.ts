import { betterAuthStrategy } from '@delmaredigital/payload-better-auth';
import type { Access, CollectionConfig } from 'payload';
import { adminOnlyFieldAccess, anyOf, hasRole, isAdmin } from '../access/helpers.ts';
import { DEFAULT_ROLE, readRole, readUserId, ROLES, STAFF_ROLES, userHasRole } from '../access/roles.ts';
import { medusaLinkEndpoint } from '../commerce/link.ts';
import { customerSummaryEndpoint } from '../crm/customer-summary.ts';

// Better Auth owns sign-in. This collection is Better Auth's `user` model,
// written by hand (as in NYC-MON packages/payload/src/collections/Users.ts)
// so it carries ATELIER's role field; every field Better Auth or one of its
// plugins writes must exist here under the plugin's name.

/** A user reads and edits their own row. */
const self: Access = ({ req }) => {
  const id = readUserId(req.user);
  return id === undefined ? false : { id: { equals: id } };
};

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    disableLocalStrategy: true,
    strategies: [betterAuthStrategy()],
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role', 'createdAt'],
  },
  // No version history: it would keep old emails and names after an edit.
  versions: false,
  access: {
    // Accounts are created by Better Auth through the adapter (overrideAccess);
    // nobody creates one over REST except an admin. That is what lets the
    // plugin's first-user guard stay off without opening role self-assignment.
    create: isAdmin,
    // Sales reps and ops look customers up; everyone else sees only themself.
    read: anyOf(hasRole(['admin', 'ops', 'sales-rep']), self),
    update: anyOf(isAdmin, self),
    delete: isAdmin,
    // Any staff role opens the admin; customers never do.
    admin: ({ req }) => {
      const role = readRole(req.user);
      return role !== undefined && (STAFF_ROLES as readonly string[]).includes(role);
    },
  },
  // POST /payload-api/users/medusa-link (prompt 3 M2): records the Medusa
  // customer id after Medusa confirms the token is this user's.
  endpoints: [medusaLinkEndpoint(), customerSummaryEndpoint],
  hooks: {
    // The foreign keys on wishlists, room projects, billing rows, consent, sessions,
    // accounts and passkeys are NOT NULL
    // with ON DELETE SET NULL (Payload's default for a required
    // relationship), so deleting a user who still owns rows would fail.
    // Their rows go first, in the same transaction.
    beforeDelete: [
      async ({ id, req }) => {
        for (const [collection, field] of [
          ['wishlists', 'customer'],
          ['room-projects', 'owner'],
          ['subscription-projections', 'user'],
          ['entitlements', 'user'],
          ['analytics-consent', 'user'],
          ['sessions', 'user'],
          ['accounts', 'user'],
          ['passkeys', 'user'],
          ['twoFactors', 'user'],
        ] as const) {
          await req.payload.delete({ collection, where: { [field]: { equals: id } }, overrideAccess: true, req });
        }
      },
    ],
  },
  fields: [
    // Email changes go through Better Auth's confirmation flow
    // (/payload-api/auth/change-email); a direct REST write would skip it.
    { name: 'email', type: 'email', required: true, unique: true, access: { update: adminOnlyFieldAccess } },
    { name: 'emailVerified', type: 'checkbox', defaultValue: false, access: { update: adminOnlyFieldAccess } },
    // Bounded so a sign-up cannot store an arbitrarily large name.
    { name: 'name', type: 'text', maxLength: 120 },
    { name: 'image', type: 'text', maxLength: 2048 },
    // Written by Better Auth's twoFactor plugin when enrolment is verified;
    // nobody sets it over REST, or a user could switch their own 2FA off.
    {
      name: 'twoFactorEnabled',
      type: 'checkbox',
      defaultValue: false,
      access: { create: () => false, update: () => false },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: DEFAULT_ROLE,
      options: [...ROLES],
      index: true,
      access: { create: adminOnlyFieldAccess, update: adminOnlyFieldAccess },
      admin: { position: 'sidebar' },
    },
    // The Medusa customer this user shops as (prompt 3 M2). Written only by
    // the medusa-link endpoint (overrideAccess), after Medusa confirms the
    // link; no REST write may set it, not even an admin's, or a profile edit
    // could point one person's orders at another.
    {
      name: 'medusaCustomerId',
      type: 'text',
      unique: true,
      index: true,
      maxLength: 64,
      access: { create: () => false, update: () => false },
      admin: { readOnly: true, position: 'sidebar' },
    },
    // The Better Auth Stripe plugin's one user field (@better-auth/stripe
    // schema `user.stripeCustomerId`, `input: false`). Written by the plugin
    // at sign-up, by POST /payload-api/stripe/customer, and cleared by a
    // `customer.deleted` webhook; never over REST, admins included, so the
    // link to a Stripe customer cannot be pointed at someone else's.
    {
      name: 'stripeCustomerId',
      type: 'text',
      unique: true,
      index: true,
      maxLength: 255,
      access: {
        create: () => false,
        update: () => false,
        read: ({ req, doc }) => userHasRole(req.user, ['admin', 'ops']) || (doc !== undefined && readUserId(req.user) === doc.id),
      },
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
};
