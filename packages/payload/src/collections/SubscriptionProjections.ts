import type { CollectionConfig } from 'payload';
import { anyOf, documentOwner, hasRole, isAdmin } from '../access/helpers.ts';
import { ENTITLEMENT_IDS } from '../entitlements/plans.ts';
import { ENTITLEMENT_STATES, RC_ENVIRONMENTS, STORES } from '../entitlements/state.ts';

// What RevenueCat last said about one user's entitlement in one environment
// (sandbox and production never share a row). Written by the RevenueCat sync
// (src/revenuecat/sync.ts) through the Local API; owners read their own rows,
// admins and ops read all, only admins may edit. An admin edit is not pushed
// to RevenueCat and is overwritten by the next sync.
export const SubscriptionProjections: CollectionConfig = {
  slug: 'subscription-projections',
  admin: { useAsTitle: 'entitlementId', defaultColumns: ['user', 'entitlementId', 'environment', 'state', 'periodEndsAt'], group: 'Billing' },
  versions: false,
  access: {
    create: isAdmin,
    read: anyOf(hasRole(['admin', 'ops']), documentOwner('user')),
    update: isAdmin,
    delete: isAdmin,
  },
  indexes: [{ fields: ['user', 'entitlementId', 'environment'], unique: true }],
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'entitlementId', type: 'select', required: true, options: [...ENTITLEMENT_IDS] },
    { name: 'environment', type: 'select', required: true, options: [...RC_ENVIRONMENTS] },
    { name: 'state', type: 'select', required: true, options: [...ENTITLEMENT_STATES] },
    { name: 'store', type: 'select', options: [...STORES] },
    { name: 'productId', type: 'text', maxLength: 255 },
    { name: 'periodEndsAt', type: 'date' },
    { name: 'gracePeriodEndsAt', type: 'date' },
    { name: 'willRenew', type: 'checkbox', defaultValue: false },
    { name: 'billingIssueDetectedAt', type: 'date' },
    { name: 'lastRcEventId', type: 'text', maxLength: 255 },
    { name: 'lastRcEventAt', type: 'date' },
    { name: 'syncedAt', type: 'date', required: true },
  ],
};
