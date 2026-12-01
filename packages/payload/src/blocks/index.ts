// The page builder's blocks. A page's `layout` and a product's `layout` (under
// the buy box) are built from these. Every block has a web renderer and a
// native renderer in packages/app/content unless its `custom.surfaces` says
// web only; the renderers read the shapes in packages/app/content/types.ts.
//
// Kept from Payload's ecommerce template (templates/ecommerce at 9402c41,
// src/blocks): Content, Media, Call to action. The template's Archive,
// Banner, Carousel, Form and Three-item grid, and the other ATELIER blocks in
// the master prompt (Editorial hero, Collection feature, Material story,
// Lookbook, Showroom teaser, Consultation call to action, Studio+ plans, Store
// locator, FAQ), are follow-ups in docs/evidence/W5/INVENTORY.md.
import type { Block, GroupField } from 'payload';
import {
  BENTO_MAX_MODULES,
  BENTO_MIN_MODULES,
  BENTO_REGISTER,
  BENTO_SIZES,
  BENTO_SOURCES,
  POSITIONED_SOURCES,
  bentoProblems,
  bentoSourceProblems,
  bentoSpecFromRows,
  type BentoRegisterId,
  type BentoRow,
  type BentoSourceRow,
} from '@acme/ui/bento/rules';

/** Where a block can render. `both` blocks have a renderer on web and in the app. */
export type BlockSurfaces = 'both' | 'web';

/**
 * A path in the store. A second leading slash is refused: `//host` is a
 * protocol-relative URL that would send the customer off the site.
 */
export const STORE_PATH = /^\/(?!\/)[a-z0-9\-/]*$/;

/** A link the storefront follows: an app path such as `/products/arc-sofa`. */
export const linkFields = (name: string, label: string, required = true, admin?: GroupField['admin']): GroupField => ({
  name,
  type: 'group',
  label,
  ...(admin ? { admin } : {}),
  fields: [
    { name: 'label', type: 'text', required, maxLength: 60 },
    {
      name: 'href',
      type: 'text',
      required,
      maxLength: 200,
      admin: { description: 'A path in the store, starting with /, for example /products/arc-sofa.' },
      validate: (value: unknown) => {
        if (value === undefined || value === null || value === '') return required ? 'Add a path.' : true;
        return typeof value === 'string' && STORE_PATH.test(value) ? true : 'Use a store path that starts with /, in lowercase letters, numbers and hyphens.';
      },
    },
  ],
});

export const BentoBlock: Block = {
  slug: 'bento',
  interfaceName: 'BentoBlock',
  labels: { singular: 'Bento', plural: 'Bentos' },
  custom: { surfaces: 'both' satisfies BlockSurfaces },
  fields: [
    {
      name: 'register',
      type: 'select',
      required: true,
      defaultValue: 'B1',
      options: BENTO_REGISTER.map((id) => ({ label: id, value: id })),
      admin: { description: 'The bento register this block follows (docs/design/STORE-CONTRACT.md §5).' },
    },
    { name: 'heading', type: 'text', required: true, maxLength: 80 },
    {
      name: 'modules',
      type: 'array',
      required: true,
      minRows: BENTO_MIN_MODULES,
      maxRows: BENTO_MAX_MODULES,
      admin: {
        description: 'Drag rows to reorder. Phones show the modules in this order; wider screens pack them into rows of 12 columns, so the sizes have to add up.',
        initCollapsed: true,
      },
      // The register as a whole: one dominant module, asymmetric sizes, rows
      // that tile the 12-column grid. The same checks BentoGrid runs.
      validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) => {
        const rows = Array.isArray(value) ? (value as BentoRow[]) : [];
        const register = typeof siblingData.register === 'string' ? siblingData.register : 'B1';
        const problems = [...bentoProblems({ register: register as BentoRegisterId, modules: bentoSpecFromRows(rows) }), ...bentoSourceProblems(rows as BentoSourceRow[])];
        return problems.length === 0 ? true : `This bento does not fit the register: ${problems.join('; ')}.`;
      },
      fields: [
        {
          name: 'moduleId',
          type: 'text',
          required: true,
          maxLength: 40,
          admin: { description: 'A short name for this module, unique in the bento, for example room or material.' },
        },
        { name: 'size', type: 'select', required: true, options: Object.entries(BENTO_SIZES).map(([value, size]) => ({ value, label: size.label })) },
        { name: 'dominant', type: 'checkbox', defaultValue: false, admin: { description: 'Exactly one module leads the bento, and it must be the largest.' } },
        {
          name: 'compactOrder',
          type: 'number',
          min: 1,
          max: BENTO_MAX_MODULES,
          admin: { description: 'Position on a phone, from 1. Leave every row empty to use the row order; set one and set them all.' },
        },
        {
          name: 'source',
          type: 'select',
          required: true,
          defaultValue: 'editorial',
          options: Object.entries(BENTO_SOURCES).map(([value, source]) => ({ value, label: source.label })),
          admin: {
            description:
              'Editorial modules show this row. Any other source fills the module from the store when the page is drawn; the row keeps its title, the body shown while the source has nothing, and the action used until the source names its own page.',
          },
        },
        {
          name: 'sourcePosition',
          type: 'number',
          min: 1,
          max: 24,
          admin: { condition: (_: unknown, row: Record<string, unknown> | undefined) => POSITIONED_SOURCES.some((s) => s === row?.source), description: 'Which showroom room, counting from 1 in the merchandiser order.' },
        },
        {
          name: 'product',
          type: 'relationship',
          relationTo: 'products',
          admin: { condition: (_: unknown, row: Record<string, unknown> | undefined) => row?.source === 'product' },
        },
        { name: 'title', type: 'text', required: true, maxLength: 80 },
        { name: 'body', type: 'textarea', maxLength: 280 },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          admin: { condition: (_: unknown, row: Record<string, unknown> | undefined) => !row?.source || row.source === 'editorial', description: 'Required for an editorial module.' },
          validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
            (siblingData.source && siblingData.source !== 'editorial') || (value !== undefined && value !== null && value !== '') ? true : 'An editorial module needs a photograph.',
        },
        linkFields('action', 'Action'),
      ],
    },
  ],
};

export const ContentBlock: Block = {
  slug: 'content',
  interfaceName: 'ContentBlock',
  labels: { singular: 'Text', plural: 'Text blocks' },
  custom: { surfaces: 'both' satisfies BlockSurfaces },
  fields: [
    { name: 'heading', type: 'text', maxLength: 120 },
    { name: 'body', type: 'textarea', required: true, maxLength: 4000, admin: { description: 'Paragraphs are separated by a blank line.' } },
  ],
};

export const MediaBlock: Block = {
  slug: 'mediaBlock',
  interfaceName: 'MediaBlock',
  labels: { singular: 'Photograph', plural: 'Photographs' },
  custom: { surfaces: 'both' satisfies BlockSurfaces },
  fields: [
    { name: 'media', type: 'upload', relationTo: 'media', required: true },
    { name: 'caption', type: 'text', maxLength: 200 },
  ],
};

export const CallToActionBlock: Block = {
  slug: 'cta',
  interfaceName: 'CallToActionBlock',
  labels: { singular: 'Call to action', plural: 'Calls to action' },
  custom: { surfaces: 'both' satisfies BlockSurfaces },
  fields: [
    { name: 'heading', type: 'text', required: true, maxLength: 120 },
    { name: 'body', type: 'textarea', maxLength: 400 },
    linkFields('action', 'Action'),
  ],
};

export const ProductRailBlock: Block = {
  slug: 'productRail',
  interfaceName: 'ProductRailBlock',
  labels: { singular: 'Product rail', plural: 'Product rails' },
  custom: { surfaces: 'both' satisfies BlockSurfaces },
  fields: [
    { name: 'heading', type: 'text', required: true, maxLength: 80 },
    { name: 'products', type: 'relationship', relationTo: 'products', hasMany: true, required: true, minRows: 2, maxRows: 12 },
  ],
};

export const ModelBlock: Block = {
  slug: 'model',
  interfaceName: 'ModelBlock',
  labels: { singular: '3D model', plural: '3D models' },
  custom: { surfaces: 'both' satisfies BlockSurfaces },
  fields: [
    { name: 'heading', type: 'text', maxLength: 80 },
    {
      name: 'model',
      type: 'relationship',
      relationTo: 'spatial-models',
      required: true,
      admin: { description: 'Shown only once the model is approved. Until then the block is left out of the page.' },
    },
  ],
};

export const PAGE_BLOCKS: Block[] = [BentoBlock, ContentBlock, MediaBlock, CallToActionBlock, ProductRailBlock, ModelBlock];

/** Product pages: everything but the bento (a page has at most two, and a product page carries none). */
export const PRODUCT_BLOCKS: Block[] = [ContentBlock, MediaBlock, CallToActionBlock, ModelBlock];
