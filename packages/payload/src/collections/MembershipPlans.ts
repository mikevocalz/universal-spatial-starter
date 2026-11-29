import type { CollectionConfig } from 'payload';
import { anyone, isAdmin } from '../access/helpers.ts';
import { ENTITLEMENT_IDS } from '../entitlements/plans.ts';

// The plans the paywall shows. Seeded with ATELIER STUDIO+ by migration
// (src/migrations, PLAN_SEEDS in src/entitlements/plans.ts). Every field is
// display or configuration: the price is text, and holding a plan is decided
// by RevenueCat, never by this collection (docs/adr/0016).
export const MembershipPlans: CollectionConfig = {
  slug: 'membership-plans',
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'entitlementId', 'displayPrice', 'active'], group: 'Billing' },
  versions: false,
  access: {
    read: anyone,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    { name: 'slug', type: 'text', required: true, unique: true, maxLength: 64 },
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    { name: 'entitlementId', type: 'select', required: true, options: [...ENTITLEMENT_IDS], index: true },
    { name: 'offeringId', type: 'text', required: true, maxLength: 120 },
    { name: 'packageId', type: 'text', required: true, maxLength: 120 },
    { name: 'appleProductId', type: 'text', required: true, maxLength: 120 },
    { name: 'googleProductId', type: 'text', required: true, maxLength: 120 },
    {
      name: 'displayPrice',
      type: 'text',
      required: true,
      maxLength: 40,
      admin: { description: 'Shown on the paywall only. The store sets what is charged.' },
    },
    { name: 'billingPeriod', type: 'select', required: true, defaultValue: 'annual', options: ['annual'] },
    { name: 'features', type: 'array', maxRows: 20, fields: [{ name: 'feature', type: 'text', required: true, maxLength: 120 }] },
    { name: 'active', type: 'checkbox', defaultValue: true, index: true },
  ],
};
