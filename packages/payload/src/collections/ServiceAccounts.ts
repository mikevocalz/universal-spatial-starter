import type { CollectionConfig } from 'payload';
import { isAdmin } from '../access/helpers.ts';
import { SERVICE_ACCOUNTS } from '../access/roles.ts';

// Machine accounts for the Medusa product sync (Prompt 3, section 1: "Never
// put a machine key on a human account"). `users` is Better Auth's user
// model, so a key there would be a Better Auth user with no way to sign in
// (docs/evidence/P3-0/AUDIT.md, section 4). This collection signs in only
// with an API key: Medusa sends `service-accounts API-Key <key>`, the header
// Payload's API-key strategy matches (payload/dist/auth/strategies/apiKey.js).
// It has no role, so no staff rule passes for it; the rules that do are
// `isServiceAccount` and `serviceAccountFieldAccess` (access/helpers.ts).
export const ServiceAccounts: CollectionConfig = {
  slug: SERVICE_ACCOUNTS,
  labels: { singular: 'Service account', plural: 'Service accounts' },
  auth: {
    useAPIKey: true,
    disableLocalStrategy: true,
  },
  admin: {
    useAsTitle: 'name',
    group: 'Settings',
    description: 'Machine access for the Medusa sync. Tick "Enable API key", save, and put the key in Medusa\'s PAYLOAD_API_KEY.',
  },
  versions: false,
  access: {
    create: isAdmin,
    read: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [{ name: 'name', type: 'text', required: true, maxLength: 80 }],
};
