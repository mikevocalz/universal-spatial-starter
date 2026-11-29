import type { CollectionConfig } from 'payload';
import { anyone, hasRole } from '../access/helpers.ts';
import { bunnyMediaAfterChange, bunnyMediaAfterDelete, bunnyMediaAfterRead, bunnyMediaBeforeDelete } from '../storage/bunnyMedia.ts';

// Ported from NYC-MON packages/payload/src/collections/Media.ts. Bytes live in
// Bunny Storage and are served from Bunny CDN; Postgres keeps the metadata
// (docs/adr/0011-neon-and-bunny-media.md). The admin redirects NYC-MON added
// for its console are not ported; W4c owns the admin views.

/** Staff who upload and edit product and room imagery. */
const mediaEditors = hasRole(['admin', 'merchandiser', 'designer']);

export const Media: CollectionConfig = {
  slug: 'media',
  versions: false,
  access: {
    read: anyone,
    create: mediaEditors,
    update: mediaEditors,
    delete: hasRole(['admin', 'merchandiser']),
  },
  upload: {
    // Development without Bunny keeps no bytes either: the record saves and
    // `url` stays empty until Bunny is configured. Production refuses to start
    // without Bunny (src/env.ts).
    disableLocalStorage: true,
    adminThumbnail: ({ doc }) => (typeof doc.bunnyUrl === 'string' ? doc.bunnyUrl : ''),
    bulkUpload: true,
    displayPreview: true,
  },
  hooks: {
    afterChange: [bunnyMediaAfterChange],
    afterRead: [bunnyMediaAfterRead],
    beforeDelete: [bunnyMediaBeforeDelete],
    afterDelete: [bunnyMediaAfterDelete],
  },
  fields: [
    {
      name: 'bunnyUrl',
      type: 'text',
      access: { create: () => false, update: () => false },
      admin: { readOnly: true, hidden: true },
    },
    { name: 'alt', type: 'text', required: true, maxLength: 300 },
  ],
};
