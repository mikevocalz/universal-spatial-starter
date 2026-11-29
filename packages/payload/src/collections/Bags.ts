import type { CollectionConfig } from 'payload';
import { adminOnlyFieldAccess, anyOf, hasRole, isAdmin, isDocumentOwner } from '../access/helpers.ts';
import { mergeEndpoint, mineEndpoint } from '../bags/endpoints.ts';
import { MAX_BAG_LINES, MAX_ID_LENGTH, MAX_LINE_QUANTITY } from '../bags/merge.ts';

// A signed-in customer's bag. Guests hold theirs on the device and merge it in
// at sign-in (docs/evidence/W4/CONTRACT.md). Product and variant ids are
// opaque strings so the bag survives W5's product schema and a move to Medusa
// (ATELIER Prompt 3, M5), which would own bags from then on.
export const Bags: CollectionConfig = {
  slug: 'bags',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['customer', 'updatedAt'],
  },
  // No version history: every merge would write one.
  versions: false,
  access: {
    // Bags are created by the endpoints below for the session's user only.
    create: isAdmin,
    // Sales reps and ops help customers with what is in their bag.
    read: anyOf(hasRole(['admin', 'ops', 'sales-rep']), isDocumentOwner),
    // Customers change their bag only through the endpoints below, which hold
    // the per-customer lock; a direct PATCH racing a merge could lose lines.
    update: isAdmin,
    delete: isAdmin,
  },
  endpoints: [mineEndpoint, mergeEndpoint],
  fields: [
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
      index: true,
      // An owner may edit their lines, never hand the bag to someone else.
      access: { create: adminOnlyFieldAccess, update: adminOnlyFieldAccess },
      admin: { position: 'sidebar' },
    },
    {
      name: 'items',
      type: 'array',
      maxRows: MAX_BAG_LINES,
      fields: [
        { name: 'productId', type: 'text', required: true, maxLength: MAX_ID_LENGTH },
        { name: 'variantId', type: 'text', maxLength: MAX_ID_LENGTH },
        {
          name: 'quantity',
          type: 'number',
          required: true,
          min: 1,
          max: MAX_LINE_QUANTITY,
          // Replaces Payload's own number check, so the range is checked here too.
          validate: (value: unknown) =>
            typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_LINE_QUANTITY
              ? true
              : `Quantity must be a whole number from 1 to ${MAX_LINE_QUANTITY}.`,
        },
      ],
    },
  ],
};
