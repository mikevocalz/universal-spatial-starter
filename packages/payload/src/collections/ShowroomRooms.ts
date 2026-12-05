import type { CollectionConfig, Endpoint, Where } from 'payload';
import { CONTENT_EDITORS, hasRole, staffOrPublished } from '../access/helpers.ts';
import { STAFF_ROLES } from '../access/roles.ts';
import { PRIVATE_HEADERS, requireEntitlement } from '../entitlements/require.ts';
import { kebabSlug } from '../fields/slug.ts';

/** Pieces in one curated room. A tour past a dozen stops reads as a catalogue. */
export const MAX_SHOWROOM_PIECES = 12;

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const vector = (value: unknown): [number, number, number] => {
  const v = isDoc(value) ? value : {};
  return [num(v.x, 0), num(v.y, 0), num(v.z, 0)];
};

/** A piece's approved model, as packages/app/content/model.ts `approvedModel` reads it. */
function presentedPiece(value: unknown) {
  // A product unpublished since the room was published is not presented.
  if (!isDoc(value) || !text(value.handle) || value._status !== 'published') return null;
  const model = isDoc(value.spatialModel) ? value.spatialModel : null;
  const url = text(model?.url);
  if (!model || model.status !== 'approved' || !/^https:\/\//.test(url)) return null;
  const width = isDoc(value.dimensionsMm) ? num(value.dimensionsMm.width, 1000) : 1000;
  return { key: text(value.handle), model: { url, scale: num(model.scale, 1), position: vector(model.position), rotation: vector(model.rotation) }, widthM: width / 1000 };
}

/**
 * `GET /payload-api/showroom-rooms/presentation/:slug`: the pieces the
 * immersive presentation places, for a published room. A room marked
 * `premium` answers them only to Studio+ (`xr-presentations`), through
 * requireEntitlement; a standard room answers everyone. The room's page, its
 * tour and every piece's product page stay open to all, and so does buying
 * any of them: the gate covers stepping into the curated room on a headset.
 * The pieces' models stay public on their product pages and the CDN, as every
 * customer's 3D preview needs them; what this gates is the presentation, the
 * curated room assembled for a headset.
 */
export const showroomPresentationEndpoint: Endpoint = {
  path: '/presentation/:slug',
  method: 'get',
  handler: async (req) => {
    const slug = req.routeParams?.slug;
    if (typeof slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return Response.json({ error: 'not_found' }, { status: 404, headers: PRIVATE_HEADERS });
    const found = await req.payload.find({
      collection: 'showroom-rooms' as never,
      where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] } as Where,
      depth: 2,
      limit: 1,
      draft: false,
      overrideAccess: true,
      req,
    });
    const room = found.docs[0] as unknown;
    if (!isDoc(room)) return Response.json({ error: 'not_found' }, { status: 404, headers: PRIVATE_HEADERS });
    const premium = room.premium === true;
    if (premium) {
      const denied = await requireEntitlement(req, 'studio_plus');
      if (denied !== null) return denied;
    }
    const pieces = (Array.isArray(room.pieces) ? room.pieces : []).map(presentedPiece).filter((p) => p !== null);
    return Response.json({ slug, title: text(room.title), premium, pieces }, { headers: premium ? PRIVATE_HEADERS : { 'Cache-Control': 'public, max-age=0, must-revalidate' } });
  },
};

// Curated rooms for the Showroom tab: a room set with pieces from the
// collection, and a short tour through it. Merchandisers and designers
// publish them; customers read published rooms only. The pieces' approved
// 3D models are what the room shows in 3D and on a headset.
export const ShowroomRooms: CollectionConfig = {
  slug: 'showroom-rooms',
  labels: { singular: 'Showroom room', plural: 'Showroom rooms' },
  admin: {
    useAsTitle: 'title', defaultColumns: ['title', 'slug', '_status', 'updatedAt'], group: 'Storefront',
    components: { views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } } },
  },
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 25 },
  access: {
    read: staffOrPublished,
    readVersions: hasRole(STAFF_ROLES),
    create: hasRole([...CONTENT_EDITORS, 'designer']),
    update: hasRole([...CONTENT_EDITORS, 'designer']),
    delete: hasRole(['admin']),
  },
  endpoints: [showroomPresentationEndpoint],
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 80 },
    kebabSlug('slug', 'The room’s address under /showroom.'),
    { name: 'summary', type: 'textarea', required: true, maxLength: 320 },
    { name: 'hero', type: 'upload', relationTo: 'media', required: true },
    {
      // W9: a premium immersive presentation (`xr-presentations`). The room's
      // page stays public; stepping into it on a headset needs Studio+.
      name: 'premium',
      label: 'Studio+ presentation',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', components: { Field: './admin/SemanticScalarFields.tsx#SemanticCheckboxField' }, description: 'Everyone sees the room and can buy its pieces. Only Studio+ members can step into it in 3D.' },
    },
    { name: 'order', type: 'number', defaultValue: 0, admin: { position: 'sidebar', components: { Field: './admin/SemanticScalarFields.tsx#SemanticNumberField' }, description: 'Lower numbers show first in the Showroom.' } },
    {
      name: 'pieces',
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
      maxRows: MAX_SHOWROOM_PIECES,
      admin: { description: 'The pieces set in this room, in tour order.' },
    },
    {
      name: 'tour',
      type: 'array',
      maxRows: MAX_SHOWROOM_PIECES,
      admin: { description: 'Stops on the room tour, each with a photograph of that corner of the room.' },
      fields: [
        { name: 'heading', type: 'text', required: true, maxLength: 80 },
        { name: 'body', type: 'textarea', required: true, maxLength: 600 },
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
      ],
    },
  ],
  timestamps: true,
};
