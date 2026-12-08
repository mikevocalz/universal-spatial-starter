import type { Access, CollectionBeforeChangeHook, CollectionConfig, Where } from 'payload';
import { APIError } from 'payload';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import { consultationEndpoints } from '../inbox/consultations.ts';
import { ADVISOR_ROLES, MAX_SLOT_MINUTES, MIN_SLOT_MINUTES } from '../inbox/limits.ts';

const SLOT_OWNERS = [...ADVISOR_ROLES, 'admin'] as const;

/**
 * Who reads which slots: `admin` all of them; an advisor their own; anyone
 * signed in the open slots still in the future, plus the ones they booked.
 */
const readSlots: Access = ({ req }) => {
  if (readRole(req.user) === 'admin') return true;
  const id = readUserId(req.user);
  if (id === undefined) return false;
  const open: Where = { and: [{ status: { equals: 'open' } }, { startsAt: { greater_than: new Date().toISOString() } }] };
  const where: Where = { or: [open, { customer: { equals: id } }, { staff: { equals: id } }] };
  return where;
};

/** An advisor edits or removes only their own open slots; booked ones change through the endpoints. */
const ownOpenSlot: Access = ({ req }) => {
  if (readRole(req.user) === 'admin') return true;
  const id = readUserId(req.user);
  if (id === undefined || !userHasRole(req.user, ADVISOR_ROLES)) return false;
  const where: Where = { and: [{ staff: { equals: id } }, { status: { equals: 'open' } }] };
  return where;
};

/**
 * The advisor is the person creating the slot (an admin may name another),
 * and the end time must fall MIN..MAX minutes after the start.
 */
const checkSlot: CollectionBeforeChangeHook = ({ data, req, operation, originalDoc }) => {
  const next = { ...data };
  if (operation === 'create' && readRole(req.user) !== 'admin') next.staff = readUserId(req.user);
  if (next.staff === undefined || next.staff === null) throw new APIError('A slot needs an advisor.', 400);
  const startsAt = new Date(String(next.startsAt ?? originalDoc?.startsAt));
  const endsAt = new Date(String(next.endsAt ?? originalDoc?.endsAt));
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (!Number.isFinite(minutes) || minutes < MIN_SLOT_MINUTES || minutes > MAX_SLOT_MINUTES) {
    throw new APIError(`A consultation lasts ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes.`, 400);
  }
  if (operation === 'create' && startsAt.getTime() <= Date.now()) throw new APIError('A slot must start in the future.', 400);
  return next;
};

/**
 * Once offered, change a slot's time through /:id/move. That endpoint checks
 * the latest revision under locks and records a booked move in the thread and
 * outbox. Generic document edits (even by admins) must not bypass it.
 */
const guardTimeChange: CollectionBeforeChangeHook = ({ data, operation, originalDoc, context }) => {
  if (operation !== 'update' || originalDoc === undefined || context?.scheduling === true) return data;
  const timeChanged = (name: 'startsAt' | 'endsAt') =>
    name in data && new Date(String(data[name])).getTime() !== new Date(String(originalDoc[name])).getTime();
  if (timeChanged('startsAt') || timeChanged('endsAt')) {
    throw new APIError('Change an existing consultation time from the Consultation calendar.', 409);
  }
  return data;
};

/** Bumps on every change, so a client holding an older copy gets a 409 instead of overwriting. */
const nextRevision = ({ operation, originalDoc }: { operation?: string; originalDoc?: Record<string, unknown> }) => {
  if (operation !== 'update') return 0;
  const current = Number(originalDoc?.revision ?? 0);
  return (Number.isInteger(current) && current >= 0 ? current : 0) + 1;
};

// A time an advisor offers for a video consultation (W8). A customer books it
// with POST /consultation-slots/:id/book; both join the Fishjam room with
// POST /consultation-slots/:id/join, which mints a peer token on the server.
export const ConsultationSlots: CollectionConfig = {
  slug: 'consultation-slots',
  admin: {
    useAsTitle: 'startsAt',
    defaultColumns: ['startsAt', 'staff', 'status', 'customer'],
    group: 'Inbox',
    components: {
      beforeList: ['./admin/ConsultationCalendar.tsx#ConsultationCalendar'],
      views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } },
    },
  },
  versions: false,
  defaultSort: 'startsAt',
  access: {
    read: readSlots,
    create: ({ req }) => userHasRole(req.user, SLOT_OWNERS),
    update: ownOpenSlot,
    delete: ownOpenSlot,
  },
  hooks: { beforeChange: [checkSlot, guardTimeChange] },
  endpoints: consultationEndpoints,
  fields: [
    { name: 'staff', type: 'relationship', relationTo: 'users', required: true, index: true, access: { update: () => false } },
    { name: 'startsAt', type: 'date', required: true, index: true, admin: { description: 'To change an existing slot, use the Consultation calendar.', date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'endsAt', type: 'date', required: true, admin: { description: 'To change an existing slot, use the Consultation calendar.', date: { pickerAppearance: 'dayAndTime' } } },
    // The advisor's note, shown with the open slot.
    { name: 'note', type: 'text', maxLength: 240 },
    // The customer's note from booking. Read by the two participants only
    // (consultations.ts never lists it with open slots) and cleared on cancel.
    { name: 'customerNote', type: 'text', maxLength: 240, access: { read: ({ req }) => readRole(req.user) === 'admin', create: () => false, update: () => false } },
    // Set by the book and cancel endpoints only.
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'open',
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Booked', value: 'booked' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
      access: { create: () => false, update: () => false },
    },
    { name: 'customer', type: 'relationship', relationTo: 'users', index: true, access: { create: () => false, update: () => false } },
    // Optimistic concurrency (#107): every write bumps it, and a move or a
    // calendar drag names the revision it saw.
    {
      name: 'revision',
      type: 'number',
      required: true,
      defaultValue: 0,
      min: 0,
      access: { create: () => false, update: () => false },
      admin: { readOnly: true, position: 'sidebar' },
      hooks: { beforeChange: [nextRevision] },
    },
    // The recurring offer this slot came from (POST /consultation-slots/series).
    { name: 'seriesId', type: 'text', maxLength: 64, index: true, access: { create: () => false, update: () => false }, admin: { readOnly: true, position: 'sidebar' } },
    { name: 'conversation', type: 'relationship', relationTo: 'conversations', access: { create: () => false, update: () => false } },
    // The Fishjam room, created on the first join. Never sent to clients.
    {
      name: 'fishjamRoomId',
      type: 'text',
      maxLength: 128,
      access: { read: ({ req }) => readRole(req.user) === 'admin', create: () => false, update: () => false },
      admin: { readOnly: true },
    },
    // Each participant's current Fishjam peer, replaced on every join.
    ...(['customerPeerId', 'staffPeerId'] as const).map((name) => ({
      name,
      type: 'text' as const,
      maxLength: 128,
      access: { read: ({ req }: { req: { user?: unknown } }) => readRole(req.user) === 'admin', create: () => false, update: () => false },
      admin: { readOnly: true, hidden: true },
    })),
  ],
};
