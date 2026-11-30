import type { CollectionConfig } from 'payload';
import { hasRole, nobody } from '../access/helpers.ts';
import { AUDIT_ACTOR_TYPES } from '../audit/log.ts';
import { LOG_READERS } from './WebhookEvents.ts';

// Who changed what, written only by src/audit/log.ts on the request that made
// the change. Immutable: no REST create, update or delete for anyone. Before
// and after are flat, scrubbed summaries, never whole documents.
export const AuditLogs: CollectionConfig = {
  slug: 'audit-logs',
  admin: {
    useAsTitle: 'action',
    defaultColumns: ['action', 'actorType', 'subjectType', 'subjectId', 'createdAt'],
    group: 'Operations',
  },
  versions: false,
  access: {
    create: nobody,
    read: hasRole(LOG_READERS),
    update: nobody,
    delete: nobody,
  },
  fields: [
    // SET NULL on delete keeps the row when the actor's account goes.
    { name: 'actor', type: 'relationship', relationTo: 'users', index: true },
    { name: 'actorType', type: 'select', required: true, options: [...AUDIT_ACTOR_TYPES] },
    { name: 'action', type: 'text', required: true, maxLength: 128, index: true },
    { name: 'subjectType', type: 'text', required: true, maxLength: 64 },
    { name: 'subjectId', type: 'text', required: true, maxLength: 255, index: true },
    { name: 'before', type: 'json' },
    { name: 'after', type: 'json' },
    { name: 'requestId', type: 'text', required: true, maxLength: 128 },
  ],
};
