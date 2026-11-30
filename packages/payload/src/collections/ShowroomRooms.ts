import type { CollectionConfig } from 'payload';
import { CONTENT_EDITORS, hasRole, staffOrPublished } from '../access/helpers.ts';
import { STAFF_ROLES } from '../access/roles.ts';
import { kebabSlug } from '../fields/slug.ts';

/** Pieces in one curated room. A tour past a dozen stops reads as a catalogue. */
export const MAX_SHOWROOM_PIECES = 12;

// Curated rooms for the Showroom tab: a room set with pieces from the
// collection, and a short tour through it. Merchandisers and designers
// publish them; customers read published rooms only. The pieces' approved
// 3D models are what the room shows in 3D and on a headset.
export const ShowroomRooms: CollectionConfig = {
  slug: 'showroom-rooms',
  labels: { singular: 'Showroom room', plural: 'Showroom rooms' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', '_status', 'updatedAt'], group: 'Storefront' },
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 25 },
  access: {
    read: staffOrPublished,
    readVersions: hasRole(STAFF_ROLES),
    create: hasRole([...CONTENT_EDITORS, 'designer']),
    update: hasRole([...CONTENT_EDITORS, 'designer']),
    delete: hasRole(['admin']),
  },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 80 },
    kebabSlug('slug', 'The room’s address under /showroom.'),
    { name: 'summary', type: 'textarea', required: true, maxLength: 320 },
    { name: 'hero', type: 'upload', relationTo: 'media', required: true },
    { name: 'order', type: 'number', defaultValue: 0, admin: { position: 'sidebar', description: 'Lower numbers show first in the Showroom.' } },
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
