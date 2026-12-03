import type { CollectionConfig } from 'payload';
import { isAdmin, nobody } from '../access/helpers.ts';
import { crmNotesRead } from '../crm/policy.ts';
import { MAX_NOTE_LENGTH, NOTE_KINDS } from '../crm/vocabulary.ts';

// Staff notes and logged contacts on a customer (PR #125). Written only by
// POST /users/:id/crm/notes (crm/endpoints.ts), which checks the customer is
// in the author's CRM scope and takes the author from the session. Notes are
// append-only: a correction is a new note. Customers never read them. They go
// with the customer's account (Users.ts beforeDelete); an author's deletion
// leaves the note with no author.
export const CustomerNotes: CollectionConfig = {
  slug: 'customer-notes',
  admin: {
    useAsTitle: 'kind',
    defaultColumns: ['customer', 'kind', 'author', 'createdAt'],
    group: 'Customers',
  },
  versions: false,
  defaultSort: '-createdAt',
  access: {
    create: nobody,
    read: crmNotesRead,
    update: nobody,
    delete: isAdmin,
  },
  fields: [
    { name: 'customer', type: 'relationship', relationTo: 'users', required: true, index: true, admin: { readOnly: true } },
    { name: 'author', type: 'relationship', relationTo: 'users', index: true, admin: { readOnly: true } },
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'note',
      options: NOTE_KINDS.map((value) => ({ label: value === 'note' ? 'Note' : `${value[0]!.toUpperCase()}${value.slice(1)}`, value })),
      admin: { readOnly: true },
    },
    { name: 'body', type: 'textarea', required: true, maxLength: MAX_NOTE_LENGTH, admin: { readOnly: true } },
  ],
};
