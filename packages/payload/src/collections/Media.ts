import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload';
import { APIError } from 'payload';
import { IMAGE_KEYS } from '@acme/assets/images/keys';
import { readRevalidateEnv } from '../env.ts';
import { revalidateProductHooks } from '../storefront/revalidate.ts';
import { anyone, hasRole } from '../access/helpers.ts';
import { bunnyMediaAfterChange, bunnyMediaAfterDelete, bunnyMediaAfterRead, bunnyMediaBeforeDelete } from '../storage/bunnyMedia.ts';

// Public Atelier photographs and documents. Bytes live in Bunny Storage and are served
// from Bunny CDN; Postgres keeps the metadata
// (docs/adr/0011-neon-and-bunny-media.md). The admin uses Payload's own
// upload views for this collection.

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
export const MEDIA_MIME_TYPES = [...PHOTO_TYPES, 'application/pdf'] as const;

export const MEDIA_MAX_BYTES = 20 * 1024 * 1024;

/** Payload's mimeTypes check sees the declared type; this one also refuses an oversized file before it reaches Bunny. */
const checkUpload: CollectionBeforeChangeHook = ({ data, req }) => {
  const file = req.file;
  if (!file) return data;
  if (!(MEDIA_MIME_TYPES as readonly string[]).includes(file.mimetype)) throw new APIError('Choose a JPEG, PNG, WebP, AVIF or public PDF.', 400);
  if (file.size > MEDIA_MAX_BYTES) throw new APIError('This file exceeds the 20 MB upload limit.', 413);
  if (file.mimetype === 'application/pdf' && (
    !file.name.toLowerCase().endsWith('.pdf') || file.data.subarray(0, 5).toString('ascii') !== '%PDF-'
  )) throw new APIError('Choose a valid PDF document.', 400);
  return data;
};

/** Staff who upload and edit product and room imagery. */
const mediaEditors = hasRole(['admin', 'merchandiser', 'designer']);

const revalidate = revalidateProductHooks(() => readRevalidateEnv(process.env), fetch, 'media');

export const Media: CollectionConfig = {
  slug: 'media',
  versions: false,
  admin: { description: 'Public product, variant and editorial photos, avatars and downloadable PDFs. Files can be read directly from the CDN.' },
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
    adminThumbnail: ({ doc }) => (typeof doc.mimeType === 'string' && doc.mimeType.startsWith('image/') && typeof doc.bunnyUrl === 'string' ? doc.bunnyUrl : ''),
    bulkUpload: true,
    mimeTypes: [...MEDIA_MIME_TYPES],
    displayPreview: true,
  },
  hooks: {
    beforeChange: [checkUpload],
    afterChange: [bunnyMediaAfterChange, revalidate.afterChange],
    afterRead: [bunnyMediaAfterRead],
    beforeDelete: [bunnyMediaBeforeDelete],
    afterDelete: [bunnyMediaAfterDelete, revalidate.afterDelete],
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
