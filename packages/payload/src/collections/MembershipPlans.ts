import type { CollectionConfig } from 'payload';
import { anyone, isAdmin } from '../access/helpers.ts';
import { ENTITLEMENT_IDS } from '../entitlements/plans.ts';

// The plans the paywall shows. Seeded with ATELIER STUDIO+ by migration
// (src/migrations, PLAN_SEEDS in src/entitlements/plans.ts). Every field is an
// identifier or display configuration. No price is stored: the price lives in
// App Store Connect, Google Play and RevenueCat Web Billing, and the paywall
// reads it from the RevenueCat offering. Holding a plan is decided by
// RevenueCat, never by this collection (docs/adr/0016).
export const MembershipPlans: CollectionConfig = {
  slug: 'membership-plans',
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'entitlementId', 'billingPeriod', 'active'], group: 'Billing' },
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
    { name: 'billingPeriod', type: 'select', required: true, defaultValue: 'annual', options: ['annual'] },
    { name: 'features', type: 'array', maxRows: 20, fields: [{ name: 'feature', type: 'text', required: true, maxLength: 120 }] },
    {
      name: 'active', type: 'checkbox', defaultValue: true, index: true,
      admin: { components: { Field: './admin/SemanticCheckboxField.tsx#SemanticCheckboxField' } },
    },
  ],
};
