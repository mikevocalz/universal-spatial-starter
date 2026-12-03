import type { CollectionConfig } from 'payload';
import { hasRole, nobody } from '../access/helpers.ts';
import { SCHEDULING_EVENT_TYPES } from '../inbox/limits.ts';
import { LOG_READERS } from './WebhookEvents.ts';

// The appointment outbox (#107). Every booking, move, cancel and reopen
// writes one row in the same Postgres transaction as the slot change, so a
// rolled-back change leaves no event and a committed one always has one.
// The messaging lane (#126) reads undispatched rows and owns delivery,
// consent and retries; this collection only records what happened.
// Rows carry ids and times, never names, notes, emails or phone numbers.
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
    read: hasRole(LOG_READERS),
    update: nobody,
    delete: nobody,
  },
  fields: [
    // `<type>:<slot id>:<slot revision>`. Unique, so a replayed transition
    // cannot write a second event for the same change.
    { name: 'occurrenceKey', type: 'text', required: true, unique: true, maxLength: 160 },
    { name: 'type', type: 'select', required: true, index: true, options: [...SCHEDULING_EVENT_TYPES] },
    // Not required: deleting a withdrawn open slot keeps its history (SET NULL).
    { name: 'slot', type: 'relationship', relationTo: 'consultation-slots', index: true },
    /** The slot's revision after the change. */
    { name: 'revision', type: 'number', required: true, min: 0 },
    /** For a move, the slot the booking left. */
    { name: 'fromSlot', type: 'relationship', relationTo: 'consultation-slots' },
    /** For a move, where the booking was before. */
    { name: 'previousStartsAt', type: 'date' },
    { name: 'customer', type: 'relationship', relationTo: 'users' },
    { name: 'staff', type: 'relationship', relationTo: 'users' },
    { name: 'startsAt', type: 'date', required: true },
    { name: 'endsAt', type: 'date', required: true },
    /** Who made the change. */
    { name: 'actor', type: 'select', required: true, options: ['customer', 'staff', 'admin', 'system'] },
    /** Set by the messaging lane once it has taken the event; null until then. */
    { name: 'dispatchedAt', type: 'date', index: true },
  ],
};
