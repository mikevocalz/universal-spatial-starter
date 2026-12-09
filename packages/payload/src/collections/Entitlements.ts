import type { CollectionConfig } from 'payload';
import { anyOf, documentOwner, hasRole, isAdmin } from '../access/helpers.ts';
import { demoEnrollment, entitlementsMeEndpoint } from '../entitlements/endpoint.ts';
import { ENTITLEMENT_IDS } from '../entitlements/plans.ts';

// One row per user per entitlement. Source `revenuecat`: the effective answer
// the sync computed from that user's projections (src/revenuecat/sync.ts), a
// summary for the admin and other services. Source `admin`: a grant an admin
// set by hand, which the sync never overwrites and which counts while active
// and unexpired. Premium checks go through requireEntitlement
// (src/entitlements/read.ts), the same answer `/entitlements/me` gives.
// Owners read their own row; only the sync and admins write.
export const ENTITLEMENT_SOURCES = ['revenuecat', 'admin'] as const;

export const Entitlements: CollectionConfig = {
  slug: 'entitlements',
  admin: { useAsTitle: 'entitlementId', defaultColumns: ['user', 'entitlementId', 'active', 'expiresAt', 'source'], group: 'Billing' },
  versions: false,
  access: {
    create: isAdmin,
    read: anyOf(hasRole(['admin', 'ops']), documentOwner('user')),
    update: isAdmin,
    delete: isAdmin,
  },
  endpoints: [entitlementsMeEndpoint, demoEnrollment],
  indexes: [{ fields: ['user', 'entitlementId'], unique: true }],
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'entitlementId', type: 'select', required: true, options: [...ENTITLEMENT_IDS] },
    {
      name: 'active', type: 'checkbox', required: true, defaultValue: false,
      admin: { components: { Field: './admin/SemanticCheckboxField.tsx#SemanticCheckboxField' } },
    },
    { name: 'expiresAt', type: 'date' },
    { name: 'source', type: 'select', required: true, defaultValue: 'revenuecat', options: [...ENTITLEMENT_SOURCES] },
  ],
};
