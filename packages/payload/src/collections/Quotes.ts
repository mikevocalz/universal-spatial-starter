import type { CollectionConfig } from 'payload';
import { isAdmin } from '../access/helpers.ts';
import { participantsOnly } from '../inbox/access.ts';
import { MAX_QUOTE_LINES, MAX_REF_LENGTH } from '../inbox/limits.ts';
import { quoteEndpoints } from '../inbox/quotes.ts';

// A proposal an advisor sends in a conversation (W8). The priced document is a
// Medusa draft order, the same one M4 uses for quotes
// (docs/evidence/M4/DECISIONS.md, row 10): Medusa owns prices, totals and the
// order the quote becomes. This row keeps the thread link, who may accept it,
// and a snapshot of the lines for the card.
export const Quotes: CollectionConfig = {
  slug: 'quotes',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'customer', 'staff', 'status', 'total', 'updatedAt'],
    group: 'Inbox',
  },
  versions: false,
  access: {
    read: participantsOnly,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  endpoints: quoteEndpoints,
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 160 },
    { name: 'note', type: 'textarea', maxLength: 2000 },
    { name: 'conversation', type: 'relationship', relationTo: 'conversations', required: true, index: true },
    { name: 'customer', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'staff', type: 'relationship', relationTo: 'users', required: true, index: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'sent',
      options: [
        { label: 'Sent', value: 'sent' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Withdrawn', value: 'withdrawn' },
      ],
    },
    // Read-only for everyone: set by the endpoints after Medusa answers.
    { name: 'medusaDraftOrderId', type: 'text', required: true, unique: true, maxLength: 64, access: { update: () => false } },
    { name: 'medusaOrderId', type: 'text', maxLength: 64, access: { update: () => false } },
    { name: 'currencyCode', type: 'text', required: true, maxLength: 3 },
    /** Medusa's total in the currency's main unit (Medusa v2 amounts). */
    { name: 'total', type: 'number', required: true, min: 0 },
    {
      name: 'lines',
      type: 'array',
      maxRows: MAX_QUOTE_LINES,
      fields: [
        { name: 'title', type: 'text', required: true, maxLength: 240 },
        { name: 'variantId', type: 'text', maxLength: MAX_REF_LENGTH },
        { name: 'quantity', type: 'number', required: true, min: 1 },
        { name: 'unitPrice', type: 'number', required: true, min: 0 },
      ],
    },
    // The room project the proposal was built from, when there was one.
    {
      name: 'room',
      type: 'group',
      fields: [
        { name: 'ref', type: 'text', maxLength: MAX_REF_LENGTH },
        { name: 'title', type: 'text', maxLength: 160 },
      ],
    },
    { name: 'acceptedAt', type: 'date', admin: { readOnly: true } },
    // After this the customer can no longer accept; prices and stock move.
    { name: 'expiresAt', type: 'date', required: true, index: true, admin: { readOnly: true } },
  ],
};
