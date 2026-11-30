import type { CollectionConfig } from 'payload';
import { documentOwner, isAdmin } from '../access/helpers.ts';
import { pushTokenEndpoints } from '../inbox/push.ts';

// Expo push tokens, one row per device (docs/adr/0006-messaging-transport.md,
// decision 3). Registered by POST /push-tokens/register for the session's
// user; a token that moves to another account moves with the new sign-in.
export const PushTokens: CollectionConfig = {
  slug: 'push-tokens',
  admin: { useAsTitle: 'token', defaultColumns: ['user', 'platform', 'updatedAt'], group: 'Inbox' },
  versions: false,
  access: {
    read: documentOwner('user'),
    create: isAdmin,
    update: isAdmin,
    delete: documentOwner('user'),
  },
  endpoints: pushTokenEndpoints,
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'token', type: 'text', required: true, unique: true, maxLength: 256 },
    {
      name: 'platform',
      type: 'select',
      required: true,
      options: [
        { label: 'iOS', value: 'ios' },
        { label: 'Android', value: 'android' },
      ],
    },
  ],
};
