import { APIError, type Access, type CollectionBeforeChangeHook, type CollectionConfig, type Endpoint, type FieldAccess, type PayloadRequest, type Where } from 'payload';
import { adminOnlyFieldAccess, anyOf, documentOwner, hasRole, isSignedIn } from '../access/helpers.ts';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import {
  ADVANCED_ROTATION_STEP,
  DEFAULT_ROOM_MM,
  FREE_ROOM_PROJECTS,
  FREE_ROTATION_STEP,
  MAX_PLACEMENTS,
  ROOM_MAX_HEIGHT_MM,
  placementProblems,
  roomSideProblem,
  type PlacementInput,
} from '../rooms/rules.ts';
import { holdsEntitlement } from '../entitlements/read.ts';
import { requireEntitlement } from '../entitlements/require.ts';
import { lockKey } from '../webhooks/lock.ts';

export const ROOM_PROJECTS_SLUG = 'room-projects';

export { FREE_ROOM_PROJECTS };

/** The error a create beyond the Free cap answers (403, the entitlement contract's body). */
export class EntitlementRequiredError extends APIError {
  constructor() {
    super('entitlement_required: studio_plus', 403, { error: 'entitlement_required', entitlement: 'studio_plus' }, true);
  }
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

/**
 * `POST /payload-api/room-projects/:id/export`: checks the gate and answers
 * 501 for an entitled owner. Export itself is later work (#64).
 */
export const roomProjectExportEndpoint: Endpoint = {
  path: '/:id/export',
  method: 'post',
  handler: async (req) => {
    const denied = await requireEntitlement(req, 'studio_plus');
    if (denied !== null) return denied;
    const id = req.routeParams?.id;
    const project = typeof id === 'string' || typeof id === 'number' ? await req.payload.findByID({ collection: 'room-projects', id, depth: 0, user: req.user, overrideAccess: false, disableErrors: true, req }) : null;
    if (project === null || project === undefined) return Response.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
    return Response.json({ error: 'not_implemented' }, { status: 501, headers: { 'Cache-Control': 'private, no-store' } });
  },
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
  const owner = roomOwner(data, originalDoc as Record<string, unknown> | undefined, req, admin);
  const studioPlus = admin || (owner !== undefined && (await holdsEntitlement(req, owner, 'studio_plus')));

  if (operation === 'create' && owner !== undefined && !admin) {
    // Inside the create's transaction (payload/dist/collections/operations/create.js:46,
    // `initTransaction`), so two creates at once cannot both pass a count of zero.
    await lockKey(req, `atelier:room-projects:${String(owner)}`);
    const { totalDocs } = await req.payload.count({ collection: ROOM_PROJECTS_SLUG as never, where: { owner: { equals: owner } }, overrideAccess: true, req });
    if (totalDocs >= FREE_ROOM_PROJECTS && !studioPlus) throw new EntitlementRequiredError();
  }

  // A PATCH that changes only the size is checked against the stored pieces too.
  const room = { widthMm: Number(data.widthMm ?? originalDoc?.widthMm), depthMm: Number(data.depthMm ?? originalDoc?.depthMm) };
  const step = studioPlus ? ADVANCED_ROTATION_STEP : FREE_ROTATION_STEP;
  const source = Array.isArray(data.placements) ? data.placements : Array.isArray(originalDoc?.placements) ? originalDoc.placements : [];
  const placements = source as PlacementInput[];
  const problems = [...new Set(placements.flatMap((placement) => placementProblems(room, placement, step)))];
  if (Array.isArray(data.placements)) problems.push(...new Set(await catalogProblems(req, placements)));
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
    create: isSignedIn,
    read: anyOf(hasRole(['admin']), documentOwner('owner'), sharedWithStaff),
    update: anyOf(hasRole(['admin']), documentOwner('owner')),
    delete: anyOf(hasRole(['admin']), documentOwner('owner')),
  },
  endpoints: [roomProjectExportEndpoint],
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
    { name: 'sharedWithDesigner', label: 'Shared with a designer', type: 'checkbox', defaultValue: false, index: true },
    { name: 'sharedAt', type: 'date', admin: { position: 'sidebar', readOnly: true } },
  ],
  timestamps: true,
};
