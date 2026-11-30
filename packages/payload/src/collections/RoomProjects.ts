import { sql } from '@payloadcms/db-postgres';
import { APIError, type Access, type CollectionBeforeChangeHook, type CollectionConfig, type PayloadRequest, type Where } from 'payload';
import { adminOnlyFieldAccess, anyOf, documentOwner, hasRole } from '../access/helpers.ts';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import {
  ADVANCED_ROTATION_STEP,
  FREE_ROOM_PROJECTS,
  FREE_ROTATION_STEP,
  MAX_PLACEMENTS,
  ROOM_MAX_HEIGHT_MM,
  placementProblems,
  roomSideProblem,
  type PlacementInput,
} from '../rooms/rules.ts';
import { holdsStudioPlus } from '../rooms/studio-plus.ts';

export const ROOM_PROJECTS_SLUG = 'room-projects';

/** A create past the Free cap: 403 with the entitlement contract's body (packages/entitlements, ENTITLEMENTS-CONTRACT). */
export class RoomLimitError extends APIError {
  constructor() {
    super('entitlement_required: studio_plus', 403, { error: 'entitlement_required', entitlement: 'studio_plus', feature: 'unlimited-rooms' }, true);
  }
}

interface PostgresSessions {
  sessions?: Record<string | number, { db?: { execute: (query: unknown) => Promise<unknown> } } | undefined>;
}

/**
 * Serialises creates per owner (as bags/lock.ts does per bag), so two at once cannot both pass a count of zero.
 * The create operation has already opened the transaction (payload/dist/collections/operations/create.js:46, `initTransaction`).
 */
async function lockOwner(req: PayloadRequest, owner: number | string): Promise<void> {
  const transactionID = await req.transactionID;
  const session = transactionID === undefined ? undefined : (req.payload.db as unknown as PostgresSessions).sessions?.[transactionID]?.db;
  if (session === undefined) throw new Error('room-projects needs an open transaction to count an owner’s rooms.');
  await session.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`atelier:room-projects:${String(owner)}`}))`);
}

function ownerOf(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'id' in value) return readUserId(value);
  return undefined;
}

/** Designers and sales reps read a room only once its owner shares it with them. */
const sharedWithStaff: Access = ({ req }) => (userHasRole(req.user, ['designer', 'sales-rep']) ? ({ sharedWithDesigner: { equals: true } } satisfies Where) : false);

const checkRoom: CollectionBeforeChangeHook = async ({ data, originalDoc, req, operation }) => {
  const owner = ownerOf(data.owner ?? originalDoc?.owner);
  const admin = readRole(req.user) === 'admin';
  const studioPlus = owner !== undefined && !admin ? await holdsStudioPlus(req, owner) : admin;

  if (operation === 'create' && owner !== undefined && !admin) {
    await lockOwner(req, owner);
    const { totalDocs } = await req.payload.count({ collection: ROOM_PROJECTS_SLUG as never, where: { owner: { equals: owner } }, overrideAccess: true, req });
    if (totalDocs >= FREE_ROOM_PROJECTS && !studioPlus) throw new RoomLimitError();
  }

  const room = { widthMm: Number(data.widthMm ?? originalDoc?.widthMm), depthMm: Number(data.depthMm ?? originalDoc?.depthMm) };
  const step = studioPlus ? ADVANCED_ROTATION_STEP : FREE_ROTATION_STEP;
  const placements = (Array.isArray(data.placements) ? data.placements : []) as PlacementInput[];
  const problems = [...new Set(placements.flatMap((placement) => placementProblems(room, placement, step)))];
  if (problems.length > 0) throw new APIError(problems.join(' '), 400, { problems }, true);

  // The share time is the server's: set when sharing turns on, cleared when it turns off.
  const shared = data.sharedWithDesigner ?? originalDoc?.sharedWithDesigner;
  if (shared !== true) data.sharedAt = null;
  else data.sharedAt = originalDoc?.sharedWithDesigner === true ? (originalDoc.sharedAt ?? null) : new Date().toISOString();
  return data;
};

// A customer's room: its measurements, the pieces placed on its floor plan
// and the material chosen for each. Owners create, read, change and delete
// their own; admins all; designers and sales reps read rooms shared with
// them. The Free cap and the Studio+ rotation step are checked here, on the
// server (docs/evidence/W7/DECISIONS.md, D2 and D3).
export const RoomProjects: CollectionConfig = {
  slug: ROOM_PROJECTS_SLUG,
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'owner', 'sharedWithDesigner', 'updatedAt'], group: 'Customers' },
  versions: false,
  access: {
    create: ({ req }) => readUserId(req.user) !== undefined,
    read: anyOf(hasRole(['admin']), documentOwner('owner'), sharedWithStaff),
    update: anyOf(hasRole(['admin']), documentOwner('owner')),
    delete: anyOf(hasRole(['admin']), documentOwner('owner')),
  },
  hooks: {
    beforeValidate: [
      // A non-admin always creates for themselves, whatever the body says.
      ({ data, req, operation }) => {
        if (operation === 'create' && data !== undefined && readRole(req.user) !== 'admin') {
          const id = readUserId(req.user);
          if (id !== undefined) return { ...data, owner: id };
        }
        return data;
      },
    ],
    beforeChange: [checkRoom],
  },
  fields: [
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: { update: adminOnlyFieldAccess },
      admin: { position: 'sidebar' },
    },
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    { name: 'notes', type: 'textarea', maxLength: 2000 },
    {
      type: 'row',
      fields: [
        { name: 'widthMm', label: 'Width (mm)', type: 'number', required: true, validate: (value: unknown) => roomSideProblem(value) },
        { name: 'depthMm', label: 'Depth (mm)', type: 'number', required: true, validate: (value: unknown) => roomSideProblem(value) },
        { name: 'heightMm', label: 'Ceiling height (mm)', type: 'number', required: true, validate: (value: unknown) => roomSideProblem(value, ROOM_MAX_HEIGHT_MM) },
      ],
    },
    {
      name: 'measuredWith',
      type: 'select',
      required: true,
      defaultValue: 'manual',
      options: [
        { label: 'Entered by hand', value: 'manual' },
        { label: 'Measured in AR', value: 'ar-plane' },
      ],
      admin: { position: 'sidebar', description: 'How the customer took the room’s measurements (docs/adr/0007).' },
    },
    {
      name: 'placements',
      type: 'array',
      maxRows: MAX_PLACEMENTS,
      admin: { description: 'Pieces on the floor plan. x and y are the footprint’s centre, in millimetres from the room’s top-left corner.' },
      fields: [
        { name: 'product', type: 'relationship', relationTo: 'products', required: true },
        { name: 'materialKey', type: 'text', required: true, maxLength: 60 },
        {
          type: 'row',
          fields: [
            { name: 'xMm', type: 'number', required: true },
            { name: 'yMm', type: 'number', required: true },
            { name: 'rotationDeg', type: 'number', required: true, defaultValue: 0 },
          ],
        },
      ],
    },
    { name: 'sharedWithDesigner', label: 'Shared with a designer', type: 'checkbox', defaultValue: false, index: true },
    { name: 'sharedAt', type: 'date', admin: { position: 'sidebar', readOnly: true } },
  ],
  timestamps: true,
};
