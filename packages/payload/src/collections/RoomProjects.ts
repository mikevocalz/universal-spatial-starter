import { APIError, type Access, type CollectionBeforeChangeHook, type CollectionConfig, type FieldAccess, type PayloadRequest, type Where } from 'payload';
import { adminOnlyFieldAccess, anyOf, documentOwner, hasRole, isSignedIn } from '../access/helpers.ts';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import {
  ADVANCED_ROTATION_STEP,
  DEFAULT_ROOM_MM,
  FREE_ROOM_PROJECTS,
  FREE_ROTATION_STEP,
  LIGHTING_FIRST_HOUR,
  LIGHTING_LAST_HOUR,
  LIGHTING_PRESETS,
  MAX_PLACEMENTS,
  lightingHourProblem,
  ROOM_MAX_HEIGHT_MM,
  placementProblems,
  roomSideProblem,
  type PlacementInput,
} from '../rooms/rules.ts';
import { holdsEntitlement } from '../entitlements/read.ts';
import { roomExportEndpoint } from '../exports/endpoints.ts';
import { lockKey } from '../webhooks/lock.ts';

export const ROOM_PROJECTS_SLUG = 'room-projects';

/** The Studio+ features a room save can need (packages/billing plans feature ids). */
export type RoomFeature = 'unlimited-rooms' | 'premium-materials' | 'lighting';

/**
 * The error a save that needs Studio+ answers (403, the entitlement
 * contract's body plus the feature, so the app can say which one).
 */
export class EntitlementRequiredError extends APIError {
  constructor(feature: RoomFeature = 'unlimited-rooms') {
    super(`entitlement_required: studio_plus (${feature})`, 403, { error: 'entitlement_required', entitlement: 'studio_plus', feature }, true);
  }
}

/** Keys among `keys` that name a Studio+ finish (materials.premium). */
async function premiumKeys(req: PayloadRequest, keys: readonly string[]): Promise<Set<string>> {
  if (keys.length === 0) return new Set();
  const found = await req.payload.find({
    collection: 'materials' as never,
    where: { and: [{ key: { in: [...keys] } }, { premium: { equals: true } }] } as Where,
    limit: keys.length,
    pagination: false,
    overrideAccess: true,
    req,
    select: { key: true } as never,
  });
  return new Set((found.docs as unknown as { key?: unknown }[]).flatMap((d) => (typeof d.key === 'string' ? [d.key] : [])));
}

const pieceKey = (p: PlacementInput) => `${String(ownerOf(p.product))}:${String(p.materialKey)}`;

/**
 * Studio+ finishes this save adds. A piece already saved in a premium finish
 * keeps it after a membership ends: the saved quantity of each product and
 * finish survives, not extra copies. A lapsed member can still rename, move
 * or share the room.
 */
async function addedPremium(req: PayloadRequest, placements: readonly PlacementInput[], before: readonly PlacementInput[]): Promise<boolean> {
  const kept = new Map<string, number>();
  for (const placement of before) {
    const key = pieceKey(placement);
    kept.set(key, (kept.get(key) ?? 0) + 1);
  }
  const added = placements.filter((placement) => {
    const key = pieceKey(placement);
    const remaining = kept.get(key) ?? 0;
    if (remaining === 0) return typeof placement.materialKey === 'string';
    kept.set(key, remaining - 1);
    return false;
  });
  if (added.length === 0) return false;
  const premium = await premiumKeys(req, [...new Set(added.map((p) => p.materialKey as string))]);
  return added.some((p) => premium.has(p.materialKey as string));
}

interface Lighting {
  readonly preset?: unknown;
  readonly hour?: unknown;
}
const lightingOf = (value: unknown): Lighting | null => (typeof value === 'object' && value !== null ? (value as Lighting) : null);
/** Lighting is on when a preset is set; off is the Free default. */
const lightingKey = (value: unknown) => {
  const l = lightingOf(value);
  return typeof l?.preset === 'string' && l.preset !== '' ? `${l.preset}@${String(l.hour ?? '')}` : '';
}

function ownerOf(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'id' in value) return readUserId(value);
  return undefined;
}

/** The owner field reads for admins and for the room's owner. */
const ownerOrAdminField: FieldAccess = ({ req, doc }) => {
  if (readRole(req.user) === 'admin') return true;
  const me = readUserId(req.user);
  return me !== undefined && doc !== undefined && String(ownerOf((doc as { owner?: unknown }).owner)) === String(me);
};

/** Designers and sales reps read a room only once its owner shares it with them. */
const sharedWithStaff: Access = ({ req }) => (userHasRole(req.user, ['designer', 'sales-rep']) ? ({ sharedWithDesigner: { equals: true } } satisfies Where) : false);

/**
 * Whose room this is, from what the server already knows: the stored owner on
 * update, the caller on a non-admin create. The body's `owner` counts only for
 * an admin; field access strips it for everyone else, but only after
 * collection hooks run, so this hook must not read it.
 */
function roomOwner(data: Record<string, unknown>, originalDoc: Record<string, unknown> | undefined, req: PayloadRequest, admin: boolean): number | string | undefined {
  if (originalDoc) return ownerOf(admin ? (data.owner ?? originalDoc.owner) : originalDoc.owner);
  return admin ? ownerOf(data.owner) : readUserId(req.user);
}

/** Placements must name published products, in a material that product offers. */
async function catalogProblems(req: PayloadRequest, placements: readonly PlacementInput[]): Promise<string[]> {
  const ids = [...new Set(placements.map((p) => ownerOf(p.product)).filter((id): id is number | string => id !== undefined))];
  if (ids.length === 0) return placements.length > 0 ? ['Every piece needs a product.'] : [];
  const found = await req.payload.find({
    collection: 'products' as never,
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] } as Where,
    depth: 1,
    limit: ids.length,
    pagination: false,
    overrideAccess: true,
    req,
    select: { materials: true } as never,
  });
  const offered = new Map<string, Set<string>>();
  for (const doc of found.docs as unknown as { id: number | string; materials?: unknown }[]) {
    const keys = (Array.isArray(doc.materials) ? doc.materials : []).flatMap((m) => (typeof m === 'object' && m !== null && typeof (m as { key?: unknown }).key === 'string' ? [(m as { key: string }).key] : []));
    offered.set(String(doc.id), new Set(keys));
  }
  const problems: string[] = [];
  for (const placement of placements) {
    const id = ownerOf(placement.product);
    const materials = id === undefined ? undefined : offered.get(String(id));
    if (!materials) problems.push('A piece is not in the shop.');
    else if (typeof placement.materialKey !== 'string' || !materials.has(placement.materialKey)) problems.push('A piece has a material its product does not offer.');
  }
  return problems;
}

const checkRoom: CollectionBeforeChangeHook = async ({ data, originalDoc, req, operation }) => {
  const admin = readRole(req.user) === 'admin';
  // Payload v4 passes an empty originalDoc even on create, and a duplicate's
  // source is not a previously owned room. Only an update uses old fields.
  const previous = operation === 'update' ? originalDoc : undefined;
  const owner = roomOwner(data, previous as Record<string, unknown> | undefined, req, admin);
  const studioPlus = admin || (owner !== undefined && (await holdsEntitlement(req, owner, 'studio_plus')));

  if (operation === 'create' && owner !== undefined && !admin) {
    // Inside the create's transaction (payload/dist/collections/operations/create.js:46,
    // `initTransaction`), so two creates at once cannot both pass a count of zero.
    await lockKey(req, `atelier:room-projects:${String(owner)}`);
    const { totalDocs } = await req.payload.count({ collection: ROOM_PROJECTS_SLUG as never, where: { owner: { equals: owner } }, overrideAccess: true, req });
    if (totalDocs >= FREE_ROOM_PROJECTS && !studioPlus) throw new EntitlementRequiredError('unlimited-rooms');
  }

  // Studio+ finishes (`premium-materials`): previewing is open, saving a new one into a room is not.
  const before = (Array.isArray(previous?.placements) ? previous.placements : []) as PlacementInput[];
  if (!studioPlus && Array.isArray(data.placements) && (await addedPremium(req, data.placements as PlacementInput[], before))) throw new EntitlementRequiredError('premium-materials');

  // Lighting simulation (`lighting`): a Free save may turn it off or leave it as it was, never set a new one.
  if (data.lighting !== undefined && data.lighting !== null && (typeof data.lighting !== 'object' || Array.isArray(data.lighting))) throw new APIError('Lighting must be a preset and an hour.', 400, undefined, true);
  if (!studioPlus && data.lighting) {
    // Judged on the stored value merged with this change, so a partial PATCH ({ hour }) counts too.
    const before = lightingOf(previous?.lighting);
    const merged = { ...(before ?? {}), ...(data.lighting as Lighting) };
    if (merged.preset !== undefined && merged.preset !== null && typeof merged.preset !== 'string') throw new APIError('Lighting must be a preset and an hour.', 400, undefined, true);
    const next = lightingKey(merged);
    if (next !== '' && next !== lightingKey(before)) throw new EntitlementRequiredError('lighting');
  }

  // A PATCH that changes only the size is checked against the stored pieces too.
  const room = { widthMm: Number(data.widthMm ?? previous?.widthMm), depthMm: Number(data.depthMm ?? previous?.depthMm) };
  const step = studioPlus ? ADVANCED_ROTATION_STEP : FREE_ROTATION_STEP;
  const source = Array.isArray(data.placements) ? data.placements : before;
  const placements = source as PlacementInput[];
  const problems = [...new Set(placements.flatMap((placement) => placementProblems(room, placement, step)))];
  if (Array.isArray(data.placements)) problems.push(...new Set(await catalogProblems(req, placements)));
  if (problems.length > 0) throw new APIError(problems.join(' '), 400, { problems }, true);

  // The share time is the server's: set when sharing turns on, cleared when it turns off.
  const shared = data.sharedWithDesigner ?? previous?.sharedWithDesigner;
  if (shared !== true) data.sharedAt = null;
  else data.sharedAt = previous?.sharedWithDesigner === true ? (previous.sharedAt ?? null) : new Date().toISOString();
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
    create: isSignedIn,
    read: anyOf(hasRole(['admin']), documentOwner('owner'), sharedWithStaff),
    update: anyOf(hasRole(['admin']), documentOwner('owner')),
    delete: anyOf(hasRole(['admin']), documentOwner('owner')),
  },
  endpoints: [roomExportEndpoint],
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
      // Staff who read a shared room see the room, not who owns it, and
      // cannot filter on the owner's account fields (`where[owner.email]`).
      access: { update: adminOnlyFieldAccess, read: ownerOrAdminField },
      admin: { position: 'sidebar' },
    },
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    { name: 'notes', type: 'textarea', maxLength: 2000 },
    {
      type: 'row',
      fields: [
        { name: 'widthMm', defaultValue: DEFAULT_ROOM_MM.widthMm, label: 'Width (mm)', type: 'number', required: true, validate: (value: unknown) => roomSideProblem(value) },
        { name: 'depthMm', defaultValue: DEFAULT_ROOM_MM.depthMm, label: 'Depth (mm)', type: 'number', required: true, validate: (value: unknown) => roomSideProblem(value) },
        { name: 'heightMm', defaultValue: DEFAULT_ROOM_MM.heightMm, label: 'Ceiling height (mm)', type: 'number', required: true, validate: (value: unknown) => roomSideProblem(value, ROOM_MAX_HEIGHT_MM) },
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
    {
      // W9 lighting simulation: the light the room view draws. Empty preset is
      // the Free default (no simulated light); setting one needs Studio+.
      name: 'lighting',
      type: 'group',
      admin: { description: 'The simulated light for this room: a colour preset and the hour of day.' },
      fields: [
        {
          name: 'preset',
          type: 'select',
          options: LIGHTING_PRESETS.map((value) => ({ label: `${value[0]!.toUpperCase()}${value.slice(1)}`, value })),
        },
        { name: 'hour', type: 'number', min: LIGHTING_FIRST_HOUR, max: LIGHTING_LAST_HOUR, validate: (value: unknown) => lightingHourProblem(value) },
      ],
    },
    { name: 'sharedWithDesigner', label: 'Shared with a designer', type: 'checkbox', defaultValue: false, index: true },
    { name: 'sharedAt', type: 'date', admin: { position: 'sidebar', readOnly: true } },
  ],
  timestamps: true,
};
