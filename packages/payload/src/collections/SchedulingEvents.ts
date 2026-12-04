import type { Access, CollectionConfig, FieldAccess } from 'payload';
import { nobody } from '../access/helpers.ts';
import { isServiceAccountUser, userHasRole } from '../access/roles.ts';
import { SCHEDULING_EVENT_TYPES } from '../inbox/limits.ts';
import { LOG_READERS } from './WebhookEvents.ts';

// The appointment outbox (#107). Every booking, move, cancel and reopen
// writes one row in the same Postgres transaction as the slot change, so a
// rolled-back change leaves no event and a committed one always has one.
// Medusa's relay (apps/medusa/src/modules/business-notifications/
// appointments.ts) reads undispatched rows with the service account, puts
// them in its notification outbox, then sets `dispatchedAt`. Delivery,
// consent and retries belong to that outbox; this collection only records
// what happened.
// Rows carry ids and times, never names, notes, emails or phone numbers.

/** Staff who read logs, and the Medusa relay. */
const readers: Access = ({ req }) => isServiceAccountUser(req.user) || userHasRole(req.user, LOG_READERS);
/** Only the relay writes, and only `dispatchedAt`. */
const relay: Access = ({ req }) => isServiceAccountUser(req.user);
const fixed: { update: FieldAccess } = { update: () => false };

export const SchedulingEvents: CollectionConfig = {
  slug: 'scheduling-events',
  admin: {
    useAsTitle: 'occurrenceKey',
    defaultColumns: ['type', 'slot', 'revision', 'createdAt', 'dispatchedAt'],
    group: 'Inbox',
  },
  versions: false,
  access: {
    create: nobody,
    read: readers,
    update: relay,
    delete: nobody,
  },
  fields: [
    // `<type>:<slot id>:<slot revision>`. Unique, so a replayed transition
    // cannot write a second event for the same change.
    { name: 'occurrenceKey', type: 'text', required: true, unique: true, maxLength: 160, access: fixed },
    { name: 'type', type: 'select', required: true, index: true, options: [...SCHEDULING_EVENT_TYPES], access: fixed },
    // Not required: deleting a withdrawn open slot keeps its history (SET NULL).
    { name: 'slot', type: 'relationship', relationTo: 'consultation-slots', index: true, access: fixed },
    /** The slot's revision after the change. */
    { name: 'revision', type: 'number', required: true, min: 0, access: fixed },
    /** For a move, the slot the booking left. */
    { name: 'fromSlot', type: 'relationship', relationTo: 'consultation-slots', access: fixed },
    /** For a move, where the booking was before. */
    { name: 'previousStartsAt', type: 'date', access: fixed },
    { name: 'customer', type: 'relationship', relationTo: 'users', access: fixed },
    { name: 'staff', type: 'relationship', relationTo: 'users', access: fixed },
    { name: 'startsAt', type: 'date', required: true, access: fixed },
    { name: 'endsAt', type: 'date', required: true, access: fixed },
    /** Who made the change. */
    { name: 'actor', type: 'select', required: true, options: ['customer', 'staff', 'admin', 'system'], access: fixed },
    /** Set by the Medusa relay once the event is in its outbox; null until then. */
    { name: 'dispatchedAt', type: 'date', index: true },
  ],
};
