import type { CollectionConfig } from 'payload';
import { isAdmin } from '../access/helpers.ts';
import { participantsOnly } from '../inbox/access.ts';
import { conversationEndpoints } from '../inbox/endpoints.ts';
import { streamEndpoint } from '../inbox/stream.ts';
import { MAX_SUBJECT_LENGTH, PREVIEW_LENGTH, TOPICS } from '../inbox/limits.ts';

// A thread between one customer and the advisor assigned to it (W8,
// docs/adr/0006-messaging-transport.md). Threads and their messages are
// written only by the endpoints in src/inbox, which take the author from the
// session; REST writes are admin-only.
export const Conversations: CollectionConfig = {
  slug: 'conversations',
  admin: {
    useAsTitle: 'subject',
    defaultColumns: ['subject', 'customer', 'staff', 'status', 'lastMessageAt'],
    group: 'Inbox',
  },
  versions: false,
  defaultSort: '-lastMessageAt',
  access: {
    read: participantsOnly,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  endpoints: [...conversationEndpoints, streamEndpoint],
  fields: [
    { name: 'subject', type: 'text', required: true, maxLength: MAX_SUBJECT_LENGTH },
    {
      name: 'topic',
      type: 'select',
      required: true,
      defaultValue: 'sales',
      options: TOPICS.map((value) => ({ label: value === 'sales' ? 'Sales' : 'Design', value })),
    },
    { name: 'customer', type: 'relationship', relationTo: 'users', required: true, index: true, admin: { position: 'sidebar' } },
    // The advisor on the thread. Empty only when no advisor of the topic's
    // role existed when the thread opened; an admin or ops assigns one.
    { name: 'staff', type: 'relationship', relationTo: 'users', index: true, admin: { position: 'sidebar' } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'open',
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Closed', value: 'closed' },
      ],
    },
    { name: 'lastMessageAt', type: 'date', index: true, admin: { readOnly: true } },
    { name: 'lastMessagePreview', type: 'text', maxLength: PREVIEW_LENGTH + 1, admin: { readOnly: true } },
    // When each side last read the thread; unread counts compare these with lastMessageAt.
    { name: 'customerReadAt', type: 'date', admin: { readOnly: true } },
    { name: 'staffReadAt', type: 'date', admin: { readOnly: true } },
  ],
};
