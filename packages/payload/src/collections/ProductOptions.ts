import type { CollectionConfig, Field } from 'payload';
import { anyone, isServiceAccount, serviceAccountFieldAccess } from '../access/helpers.ts';

// A Medusa product option ("Material") and its values, copied by the Medusa
// sync (apps/medusa/src/workflows/sync-products-to-payload.ts), as in Medusa's
// Payload guide (https://docs.medusajs.com/resources/integrations/guides/payload,
// step 2g). Medusa owns both (Prompt 3, section 1), so only the sync's service
// account writes them; the guide's `is_from_medusa` flag is replaced by that
// account (law 5). Each row is keyed by its Medusa id.

/** The Medusa id: unique, hidden, written once by the sync. */
const medusaId = (label: string): Field => ({
  name: 'medusaId',
  label,
  type: 'text',
  required: true,
  unique: true,
  index: true,
  access: { create: serviceAccountFieldAccess, update: serviceAccountFieldAccess },
  admin: { hidden: true },
});

const syncOnly = { read: anyone, create: isServiceAccount, update: isServiceAccount, delete: isServiceAccount };

export const ProductOptions: CollectionConfig = {
  slug: 'product-options',
  labels: { singular: 'Product option', plural: 'Product options' },
  admin: { useAsTitle: 'title', group: 'Catalog', description: 'Copied from Medusa. Edit options in Medusa.' },
  // No history: Medusa holds the record, and the sync rewrites these rows.
  versions: false,
  access: syncOnly,
  fields: [
    medusaId('Medusa option id'),
    { name: 'title', type: 'text', required: true, maxLength: 120, admin: { readOnly: true } },
    // Read through the values' `option` relationship, so the sync writes each
    // link once and the two sides cannot disagree.
    { name: 'values', type: 'join', collection: 'option-values', on: 'option' },
  ],
  timestamps: true,
};

export const OptionValues: CollectionConfig = {
  slug: 'option-values',
  labels: { singular: 'Option value', plural: 'Option values' },
  admin: { useAsTitle: 'value', group: 'Catalog', description: 'Copied from Medusa. Edit option values in Medusa.' },
  // No history: Medusa holds the record, and the sync rewrites these rows.
  versions: false,
  access: syncOnly,
  fields: [
    medusaId('Medusa option value id'),
    { name: 'value', type: 'text', required: true, maxLength: 120, admin: { readOnly: true } },
    { name: 'option', type: 'relationship', relationTo: 'product-options', required: true, index: true, admin: { readOnly: true } },
  ],
  timestamps: true,
};
