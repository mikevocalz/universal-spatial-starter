import type { CollectionConfig } from 'payload';
import { adminOnlyFieldAccess, anyOf, documentOwner, hasRole, isAdmin, isSignedIn } from '../access/helpers.ts';
import { readRole, readUserId } from '../access/roles.ts';

// A user's analytics choices, one row per user, off until they opt in. The
// owner creates and changes their own row; admins and ops read all rows;
// nobody else reads or writes them.
export const AnalyticsConsent: CollectionConfig = {
  slug: 'analytics-consent',
  admin: { useAsTitle: 'id', defaultColumns: ['user', 'analytics', 'crashReports', 'updatedAt'], group: 'Operations' },
  versions: false,
  access: {
    create: isSignedIn,
    read: anyOf(hasRole(['admin', 'ops']), documentOwner('user')),
    update: anyOf(isAdmin, documentOwner('user')),
    delete: anyOf(isAdmin, documentOwner('user')),
  },
  hooks: {
    beforeValidate: [
      // A signed-in non-admin always writes their own row, whatever the body says.
      ({ data, req, operation }) => {
        if (operation === 'create' && data !== undefined && readRole(req.user) !== 'admin') {
          const id = readUserId(req.user);
          if (id !== undefined) return { ...data, user: id };
        }
        return data;
      },
    ],
  },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
      index: true,
      // Set from the session on create (hook above); only an admin can move a row.
      access: { update: adminOnlyFieldAccess },
    },
    { name: 'analytics', type: 'checkbox', required: true, defaultValue: false },
    { name: 'crashReports', type: 'checkbox', required: true, defaultValue: false },
    { name: 'policyVersion', type: 'text', maxLength: 40 },
    { name: 'updatedVia', type: 'select', options: ['web', 'ios', 'android'] },
  ],
};
