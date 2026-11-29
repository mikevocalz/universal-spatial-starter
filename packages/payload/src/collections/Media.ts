import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload';
import { APIError } from 'payload';
import { IMAGE_KEYS } from '@acme/assets/images/keys';
import { anyone, hasRole } from '../access/helpers.ts';
import { bunnyMediaAfterChange, bunnyMediaAfterDelete, bunnyMediaAfterRead, bunnyMediaBeforeDelete } from '../storage/bunnyMedia.ts';

// Ported from NYC-MON packages/payload/src/collections/Media.ts. Bytes live in
// Bunny Storage and are served from Bunny CDN; Postgres keeps the metadata
// (docs/adr/0011-neon-and-bunny-media.md). The admin redirects NYC-MON added
// for its console are not ported; W4c owns the admin views.

/**
 * Raster photographs only. SVG and HTML can carry script, and the CDN serves
 * these files from a public origin, so a staff upload must never be markup.
 */
export const MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

/** The largest photograph: the 3072 px heroes are under 2 MB, so this leaves room without inviting video. */
export const MEDIA_MAX_BYTES = 20 * 1024 * 1024;

/** Payload's mimeTypes check sees the declared type; this one also refuses an oversized file before it reaches Bunny. */
const checkUpload: CollectionBeforeChangeHook = ({ data, req }) => {
  const file = req.file;
  if (!file) return data;
  if (!(MEDIA_MIME_TYPES as readonly string[]).includes(file.mimetype)) throw new APIError('Upload a JPEG, PNG, WebP or AVIF photograph.', 400);
  if (file.size > MEDIA_MAX_BYTES) throw new APIError('This photograph is over 20 MB. Export it smaller and upload again.', 413);
  return data;
};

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
    mimeTypes: [...MEDIA_MIME_TYPES],
    displayPreview: true,
  },
  hooks: {
    beforeChange: [checkUpload],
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
    {
      // The app bundles this photograph (packages/assets/images), so the
      // storefront draws it on first launch, offline and before Bunny is set
      // up. Records without one load from the CDN.
      name: 'starterAsset',
      type: 'select',
      options: IMAGE_KEYS.map((key) => ({ label: key, value: key })),
      admin: { position: 'sidebar', description: 'The bundled copy of this photograph, if the app ships one.' },
    },
  ],
};
