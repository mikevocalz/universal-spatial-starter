import { APIError, type CollectionConfig, type Endpoint } from 'payload';
import { adminOnlyFieldAccess, anyOf, documentOwner, hasRole, isSignedIn } from '../access/helpers.ts';
import { readRole, readUserId } from '../access/roles.ts';
import { holdsEntitlement } from '../entitlements/read.ts';
import { requireEntitlement } from '../entitlements/require.ts';
import { lockKey } from '../webhooks/lock.ts';

/** Room projects a Free user may own. Studio+ is unlimited. */
export const FREE_ROOM_PROJECTS = 1;

/** The error a create beyond the Free cap answers (403, contract code). */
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

/**
 * `POST /payload-api/room-projects/:id/export`: a stub that checks the gate
 * and answers 501 for an entitled owner. Export itself is later work.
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

// A user's room projects. Owners create, read, change and delete their own;
// admins all; designers and sales reps read. The Free cap is enforced on the
// server in beforeChange, under a per-owner lock, so two creates at once
// cannot both pass a count of zero (docs/adr/0016).
export const RoomProjects: CollectionConfig = {
  slug: 'room-projects',
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'owner', 'updatedAt'] },
  versions: false,
  access: {
    create: isSignedIn,
    read: anyOf(hasRole(['admin', 'designer', 'sales-rep']), documentOwner('owner')),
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
    beforeChange: [
      async ({ data, req, operation }) => {
        if (operation !== 'create') return data;
        const owner = ownerOf(data.owner);
        if (owner === undefined) return data;
        // beforeChange runs inside the create's transaction; the lock holds until it ends.
        await lockKey(req, `atelier:room-projects:${String(owner)}`);
        const { totalDocs } = await req.payload.count({ collection: 'room-projects', where: { owner: { equals: owner } }, overrideAccess: true, req });
        if (totalDocs >= FREE_ROOM_PROJECTS && !(await holdsEntitlement(req, owner, 'studio_plus'))) throw new EntitlementRequiredError();
        return data;
      },
    ],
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
  ],
};
