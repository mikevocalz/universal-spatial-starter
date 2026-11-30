import type { CollectionConfig } from 'payload';
import { adminOnlyFieldAccess, anyOf, hasRole, isAdmin, isDocumentOwner } from '../access/helpers.ts';
import { mineEndpoint, toggleEndpoint } from '../wishlists/endpoints.ts';
import { isProductId, itemsProblem, MAX_WISHLIST_ITEMS } from '../wishlists/rules.ts';

// A signed-in customer's saved products, keyed by Medusa product id (ATELIER
// Prompt 3, M5). The bag left Payload for Medusa carts
// (docs/evidence/M2/DECISIONS.md, decision 3); wishlists stayed because
// Medusa has none.
export const Wishlists: CollectionConfig = {
  slug: 'wishlists',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['customer', 'updatedAt'],
  },
  // No version history: every toggle would write one.
  versions: false,
  access: {
    // Wishlists are created by the endpoints below for the session's user only.
    create: isAdmin,
    // Sales reps and ops help customers with what they have saved.
    read: anyOf(hasRole(['admin', 'ops', 'sales-rep']), isDocumentOwner),
    // Customers change their wishlist only through the endpoints below, which
    // hold the per-customer lock; a direct PATCH racing a toggle could lose a product.
    update: isAdmin,
    delete: isAdmin,
  },
  endpoints: [mineEndpoint, toggleEndpoint],
  fields: [
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
      index: true,
      access: { create: adminOnlyFieldAccess, update: adminOnlyFieldAccess },
      admin: { position: 'sidebar' },
    },
    {
      name: 'items',
      type: 'array',
      maxRows: MAX_WISHLIST_ITEMS,
      // Replaces Payload's own array check, so the row limit is checked here too.
      validate: (value: unknown) => itemsProblem(value),
      fields: [
        {
          name: 'productId',
          label: 'Medusa product id',
          type: 'text',
          required: true,
          maxLength: 69,
          validate: (value: unknown) => (isProductId(value) ? true : 'Enter a Medusa product id (prod_...).'),
        },
      ],
    },
  ],
};
