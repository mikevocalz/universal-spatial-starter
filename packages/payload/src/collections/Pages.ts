import type { CollectionConfig } from 'payload';
import { CONTENT_EDITORS, hasRole, staffOrPublished } from '../access/helpers.ts';
import { linkFields, PAGE_BLOCKS } from '../blocks/index.ts';
import { kebabSlug } from '../fields/slug.ts';
import { STAFF_ROLES } from '../access/roles.ts';
import { readRevalidateEnv } from '../env.ts';
import { revalidatePageHooks } from '../storefront/revalidate.ts';

// A publish reaches the storefront's server-rendered home and collection
// landings through /api/revalidate (`page:<slug>`), without a rebuild.
const revalidate = revalidatePageHooks(() => readRevalidateEnv(process.env));

// Storefront pages built from blocks (Payload's ecommerce template,
// templates/ecommerce at 9402c41, src/collections/Pages). The `home` page is
// Atelier Home on web and in the app. A page lists the surfaces it appears
// on; each block renders on both unless its config marks it web only.
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'surface', '_status', 'updatedAt'],
    group: 'Storefront',
    components: { views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } } },
  },
  versions: { drafts: { autosave: { interval: 800 }, schedulePublish: true }, maxPerDoc: 50 },
  access: {
    read: staffOrPublished,
    // Version history holds earlier published copies of pages that may since
    // have been unpublished or rewritten; only staff read it. Without this,
    // readVersions falls back to `read` and the published filter matches old
    // snapshots.
    readVersions: hasRole(STAFF_ROLES),
    create: hasRole(CONTENT_EDITORS),
    update: hasRole(CONTENT_EDITORS),
    delete: hasRole(['admin']),
  },
  hooks: { afterChange: [revalidate.afterChange], afterDelete: [revalidate.afterDelete] },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 120, admin: { components: { Field: './admin/SemanticTextField.tsx#SemanticTextField' } } },
    kebabSlug('slug', 'The page address. "home" is Atelier Home.'),
    {
      name: 'surface',
      type: 'select',
      required: true,
      defaultValue: 'both',
      options: [
        { label: 'Web and app', value: 'both' },
        { label: 'Web only', value: 'web' },
        { label: 'App only', value: 'app' },
      ],
      admin: { position: 'sidebar', components: { Field: './admin/SemanticSelectField.tsx#SemanticSelectField' } },
    },
    {
      name: 'hero',
      type: 'group',
      fields: [
        {
          name: 'impact',
          type: 'select',
          required: true,
          defaultValue: 'high',
          options: [
            { label: 'None', value: 'none' },
            { label: 'High: full-bleed photograph', value: 'high' },
            { label: 'Medium: photograph beside the heading', value: 'medium' },
            { label: 'Low: heading only', value: 'low' },
          ],
          admin: { components: { Field: './admin/SemanticSelectField.tsx#SemanticSelectField' } },
        },
        { name: 'heading', type: 'text', maxLength: 120, admin: { condition: (_, sibling) => sibling?.impact !== 'none' } },
        { name: 'body', type: 'textarea', maxLength: 400, admin: { components: { Field: './admin/SemanticTextareaField.tsx#SemanticTextareaField' }, condition: (_, sibling) => sibling?.impact !== 'none' } },
        { name: 'media', type: 'upload', relationTo: 'media', admin: { condition: (_, sibling) => sibling?.impact === 'high' || sibling?.impact === 'medium' } },
        linkFields('action', 'Action', false, { condition: (_, sibling) => sibling?.impact !== 'none' }),
      ],
    },
    { name: 'layout', type: 'blocks', blocks: PAGE_BLOCKS, required: true, minRows: 1 },
  ],
  timestamps: true,
};
