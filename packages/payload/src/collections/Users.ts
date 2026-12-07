import { betterAuthStrategy } from '@delmaredigital/payload-better-auth';
import type { Access, CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionBeforeDeleteHook, CollectionConfig } from 'payload';
import { adminOnlyFieldAccess, anyOf, hasRole, isAdmin } from '../access/helpers.ts';
import { DEFAULT_ROLE, readRole, readUserId, ROLES, STAFF_ROLES, userHasRole } from '../access/roles.ts';
import { writeAuditLog } from '../audit/log.ts';
import { profilePhoneEndpoints } from '../auth/profile-phone.ts';
import { medusaLinkEndpoint } from '../commerce/link.ts';
import { customerSummaryEndpoint } from '../crm/customer-summary.ts';
import { crmEndpoints } from '../crm/endpoints.ts';
import {
  crmSelfOrStaffFieldRead,
  crmStaffFieldRead,
  selfOnlyFieldUpdate,
  selfOrManagerFieldUpdate,
} from '../crm/policy.ts';
import { CONSENT_CHANNELS, CUSTOMER_SEGMENTS, SEGMENT_LABELS } from '../crm/vocabulary.ts';

// Better Auth owns sign-in. This collection is Better Auth's `user` model,
// written by hand so it carries ATELIER's role field; every field Better Auth
// or one of its plugins writes must exist here under the plugin's name.

/** A user reads and edits their own row. */
const self: Access = ({ req }) => {
  const id = readUserId(req.user);
  return id === undefined ? false : { id: { equals: id } };
};

type Doc = Record<string, unknown>;

function consentOf(doc: unknown): Record<string, boolean> {
  const group = ((doc as Doc | undefined)?.communication ?? {}) as Doc;
  return Object.fromEntries(CONSENT_CHANNELS.map((channel) => [channel, group[channel] === true]));
}

const consentChanged = (a: unknown, b: unknown) => CONSENT_CHANNELS.some((channel) => consentOf(a)[channel] !== consentOf(b)[channel]);

/** Stamps when a customer last changed a communication choice; the stamp is never client-written. */
const stampConsent: CollectionBeforeChangeHook = ({ data, originalDoc, operation }) => {
  if (operation !== 'update' || data?.communication === undefined) return data;
  const previous = (originalDoc?.communication ?? {}) as Doc;
  const next = { ...previous, ...(data.communication as Doc) };
  if (!consentChanged(originalDoc, { communication: next })) return data;
  return { ...data, communication: { ...next, consentUpdatedAt: new Date().toISOString() } };
};

/** Records each consent change, with the channels before and after and nothing else, in the same transaction. */
const auditConsent: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (operation !== 'update' || !consentChanged(previousDoc, doc)) return doc;
  await writeAuditLog(req, {
    action: 'crm.consent.changed',
    actorType: req.user ? 'user' : 'system',
    subjectType: 'users',
    subjectId: doc.id as number,
    before: consentOf(previousDoc),
    after: consentOf(doc),
  });
  return doc;
};

/**
 * Erases a customer's CRM record with the account (deletion and retention,
 * PR #125): notes, Inbox threads with their messages, and quotes go; a booked
 * consultation is cancelled and its customer fields cleared, so the advisor's
 * calendar keeps the slot. Orders and returns stay in Medusa, which owns them
 * as commercial records. One audit row records the counts, never the content.
 */
const eraseCrmRecord: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const by = (field: string) => ({ [field]: { equals: id } });
  const threads = await req.payload.find({ collection: 'conversations', where: by('customer'), depth: 0, pagination: false, select: {}, overrideAccess: true, req });
  const threadIds = threads.docs.map((doc) => doc.id);
  if (threadIds.length > 0) await req.payload.delete({ collection: 'messages', where: { conversation: { in: threadIds } }, overrideAccess: true, req });
  const quotes = await req.payload.delete({ collection: 'quotes', where: by('customer'), overrideAccess: true, req });
  if (threadIds.length > 0) await req.payload.delete({ collection: 'conversations', where: { id: { in: threadIds } }, overrideAccess: true, req });
  const notes = await req.payload.delete({ collection: 'customer-notes', where: by('customer'), overrideAccess: true, req });
  const slots = await req.payload.update({
    collection: 'consultation-slots',
    where: by('customer'),
    data: { status: 'cancelled', customer: null, conversation: null, customerNote: null },
    depth: 0,
    overrideAccess: true,
    req,
  });
  const erased = { notes: notes.docs.length, conversations: threadIds.length, quotes: quotes.docs.length, appointments: slots.docs.length };
  if (Object.values(erased).some((count) => count > 0)) {
    await writeAuditLog(req, { action: 'crm.customer.erased', actorType: req.user ? 'user' : 'system', subjectType: 'users', subjectId: id, after: erased });
  }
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
  // The CRM (PR #125) extends this collection rather than adding a second
  // customer record; its static paths come before the `/:id` ones.
  endpoints: [medusaLinkEndpoint(), ...crmEndpoints, customerSummaryEndpoint, ...profilePhoneEndpoints],
  hooks: {
    beforeChange: [stampConsent],
    afterChange: [auditConsent],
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
      eraseCrmRecord,
    ],
  },
  fields: [
    // Email changes go through Better Auth's confirmation flow
    // (/payload-api/auth/change-email); a direct REST write would skip it.
    { name: 'email', type: 'email', required: true, unique: true, access: { update: adminOnlyFieldAccess } },
    { name: 'emailVerified', type: 'checkbox', defaultValue: false, access: { update: adminOnlyFieldAccess } },
    // Bounded so a sign-up cannot store an arbitrarily large name.
    { name: 'name', type: 'text', maxLength: 120 },
    {
      name: 'profilePhone', type: 'text', maxLength: 16,
      access: { read: () => false, create: () => false, update: () => false },
      admin: { hidden: true },
    },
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
    // CRM (PR #125). The advisor and segments are written only by
    // PATCH /users/:id/crm, which checks scope and writes an audit row.
    {
      name: 'advisor',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      // No filterOptions: Payload validates them as the saving user, and a
      // customer cannot read their advisor's row, so their own profile edits
      // would fail. PATCH /users/:id/crm checks the role instead.
      access: { read: crmSelfOrStaffFieldRead, create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true, condition: (data) => data?.role === 'customer', description: 'The sales rep or designer who looks after this customer. Changed from the CRM panel.' },
    },
    {
      name: 'segments',
      type: 'select',
      hasMany: true,
      options: CUSTOMER_SEGMENTS.map((value) => ({ label: SEGMENT_LABELS[value], value })),
      access: { read: crmStaffFieldRead, create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true, condition: (data) => data?.role === 'customer' },
    },
    // The customer's own choices. Off until they opt in; only they change them.
    {
      name: 'communication',
      type: 'group',
      access: { read: crmSelfOrStaffFieldRead, create: () => false, update: selfOnlyFieldUpdate },
      admin: { condition: (data) => data?.role === 'customer', description: 'Set by the customer. Staff cannot opt a customer in.' },
      fields: [
        { name: 'email', type: 'checkbox', defaultValue: false, label: 'Email updates' },
        { name: 'sms', type: 'checkbox', defaultValue: false, label: 'Text messages' },
        { name: 'push', type: 'checkbox', defaultValue: false, label: 'Push notifications' },
        { name: 'consentUpdatedAt', type: 'date', access: { create: () => false, update: () => false }, admin: { readOnly: true } },
      ],
    },
    // Coarse location for routing to a showroom and scheduling across time zones; never a street address.
    {
      name: 'location',
      type: 'group',
      access: { read: crmSelfOrStaffFieldRead, create: () => false, update: selfOrManagerFieldUpdate },
      admin: { condition: (data) => data?.role === 'customer' },
      fields: [
        { name: 'city', type: 'text', maxLength: 80 },
        { name: 'region', type: 'text', maxLength: 80 },
        { name: 'country', type: 'text', maxLength: 2 },
        { name: 'timeZone', type: 'text', maxLength: 64 },
      ],
    },
    {
      name: 'crmPanel',
      type: 'ui',
      admin: {
        condition: (data) => data?.role === 'customer',
        components: { Field: './admin/CustomerCrmPanel.tsx#CustomerCrmPanel' },
      },
    },
  ],
};
