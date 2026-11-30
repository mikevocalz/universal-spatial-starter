import type { CollectionConfig } from 'payload';
import { isAdmin } from '../access/helpers.ts';
import { MAX_MESSAGE_LENGTH } from '../inbox/limits.ts';
import { announceMessage } from '../inbox/notify.ts';

// One message in a conversation (W8). REST reads are admin-only: participants
// read through GET /conversations/:id/messages, which checks the thread's two
// participants first, so a message never leaks through a relationship query.
export const Messages: CollectionConfig = {
  slug: 'messages',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['conversation', 'author', 'kind', 'createdAt'],
    group: 'Inbox',
  },
  versions: false,
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    // Wakes the open streams for this thread and pushes to the other side.
    afterChange: [announceMessage],
  },
  fields: [
    { name: 'conversation', type: 'relationship', relationTo: 'conversations', required: true, index: true },
    // Empty for messages the system writes (a quote accepted, a call booked).
    { name: 'author', type: 'relationship', relationTo: 'users', index: true },
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'text',
      options: [
        { label: 'Text', value: 'text' },
        { label: 'Product', value: 'product' },
        { label: 'Room', value: 'room' },
        { label: 'Quote', value: 'quote' },
        { label: 'System', value: 'system' },
      ],
    },
    { name: 'body', type: 'textarea', maxLength: MAX_MESSAGE_LENGTH },
    { name: 'product', type: 'relationship', relationTo: 'products' },
    { name: 'quote', type: 'relationship', relationTo: 'quotes' },
    // A W7 room project (collections/RoomProjects.ts). Only one the thread's
    // customer owns can be shared (inbox/endpoints.ts).
    { name: 'roomProject', type: 'relationship', relationTo: 'room-projects' },
  ],
};
