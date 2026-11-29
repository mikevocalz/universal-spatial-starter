import type { CollectionConfig, FieldHook, Validate } from 'payload';
import { adminOnlyFieldAccess, CONTENT_EDITORS, hasRole, staffOrPublished } from '../access/helpers.ts';
import { STAFF_ROLES, userHasRole } from '../access/roles.ts';
import { PRODUCT_BLOCKS } from '../blocks/index.ts';
import { scaleMismatches } from '../models/glb.ts';
import { kebabSlug } from '../fields/slug.ts';

// A product's content: the words, pictures, 3D model and page blocks a
// customer reads. Price, variants and stock are Medusa's (ATELIER Prompt 3,
// section 1, "One owner per fact"), so this document has none of them. Each
// product is keyed by `handle`, the Medusa product handle, and later by
// `medusaId`, which only the sync's service account writes (Prompt 3, M1).
// Until Medusa lands the seed writes these documents from the asset pack.

type ModelFacts = { boundsMm?: { width?: number | null; height?: number | null; depth?: number | null } | null; scale?: number | null; materialSlots?: { name?: string | null }[] | null };

const idOf = (value: unknown): number | string | undefined => {
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'id' in value) return idOf((value as { id: unknown }).id);
  return undefined;
};

/** A product's model, read once per request whatever the caller may see (the facts are not customer data). */
async function modelFacts(req: Parameters<FieldHook>[0]['req'], value: unknown): Promise<ModelFacts | null> {
  const id = idOf(value);
  if (id === undefined) return null;
  const cache = (req.context.modelFacts ??= new Map()) as Map<string, ModelFacts | null>;
  const key = String(id);
  if (!cache.has(key)) {
    const doc = await req.payload
      .findByID({ collection: 'spatial-models' as never, id, depth: 0, overrideAccess: true, req, select: { boundsMm: true, scale: true, materialSlots: true } as never })
      .catch(() => null);
    cache.set(key, (doc as ModelFacts | null) ?? null);
  }
  return cache.get(key) ?? null;
}

/** The scale check, shown on the edit screen: the model against the declared dimensions. */
const modelFit: FieldHook = async ({ findMany, req, siblingData }) => {
  // Staff only (it describes models still in review), and lists skip it: one
  // model read per row is not worth a column.
  if (findMany || !userHasRole(req.user, STAFF_ROLES)) return undefined;
  const model = await modelFacts(req, siblingData.spatialModel);
  const bounds = model?.boundsMm;
  if (!model || !bounds || typeof bounds.width !== 'number' || typeof bounds.height !== 'number' || typeof bounds.depth !== 'number') return undefined;
  const problems = scaleMismatches({ width: bounds.width, height: bounds.height, depth: bounds.depth }, model.scale ?? 1, siblingData.dimensionsMm ?? {});
  return problems.length === 0 ? 'The model matches the declared dimensions within 2%.' : `Check the model's scale before approving: ${problems.join('; ')}.`;
};

/** A mapping's slot must be one the assigned model has. */
const slotInModel: Validate = async (value, { req, data }) => {
  if (typeof value !== 'string' || value === '') return 'Pick the model material this option retextures.';
  const model = await modelFacts(req, (data as { spatialModel?: unknown }).spatialModel);
  if (!model) return 'Assign a 3D model before mapping materials to it.';
  const slots = (model.materialSlots ?? []).map((slot) => slot.name);
  return slots.includes(value) ? true : `The model has no material named "${value}". Its materials are: ${slots.join(', ') || 'none'}.`;
};

export const Products: CollectionConfig = {
  slug: 'products',
  labels: { singular: 'Product', plural: 'Products' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'collection', '_status', 'updatedAt'],
    group: 'Catalog',
    description: 'Words, photographs, the 3D model and page blocks. Price, variants and stock live in Medusa.',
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
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 120 },
    kebabSlug('handle', 'The product handle, shared with Medusa, and the last part of the product URL.'),
    {
      name: 'medusaId',
      type: 'text',
      unique: true,
      index: true,
      access: { create: adminOnlyFieldAccess, update: adminOnlyFieldAccess },
      admin: { position: 'sidebar', readOnly: true, description: 'Written by the Medusa sync.' },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: ['living', 'dining', 'bedroom', 'office', 'lighting', 'outdoor'].map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) })),
      admin: { position: 'sidebar' },
    },
    { name: 'collection', type: 'text', maxLength: 80, admin: { position: 'sidebar', description: 'The curated collection, for example Soft Forms.' } },
    { name: 'designNote', type: 'textarea', required: true, maxLength: 600 },
    {
      name: 'dimensionsMm',
      label: 'Dimensions (mm)',
      type: 'group',
      fields: [
        { name: 'width', type: 'number', required: true, min: 1 },
        { name: 'depth', type: 'number', required: true, min: 1 },
        { name: 'height', type: 'number', required: true, min: 1 },
      ],
    },
    { name: 'weightKg', type: 'number', min: 0 },
    { name: 'care', type: 'textarea', maxLength: 1200 },
    { name: 'leadTimeWeeks', type: 'number', min: 0, max: 52 },
    {
      name: 'deliveryClass',
      type: 'select',
      required: true,
      defaultValue: 'white-glove',
      options: [
        { label: 'Parcel', value: 'parcel' },
        { label: 'White-glove', value: 'white-glove' },
      ],
    },
    {
      name: 'gallery',
      type: 'array',
      minRows: 1,
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
        { name: 'materialKey', type: 'text', maxLength: 60, admin: { description: 'Show this photograph when the customer picks this material option.' } },
      ],
    },
    { name: 'materials', type: 'relationship', relationTo: 'materials', hasMany: true },
    {
      name: 'spatialModel',
      label: '3D model',
      type: 'relationship',
      relationTo: 'spatial-models',
      admin: { position: 'sidebar', description: 'Pick another model to swap it. Customers see it on the product page, in the configurator and in AR once it is approved.' },
    },
    {
      name: 'arPlacement',
      label: 'AR placement',
      type: 'select',
      defaultValue: 'floor',
      options: [
        { label: 'Floor', value: 'floor' },
        { label: 'Wall', value: 'wall' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'modelFit',
      label: 'Model scale check',
      type: 'text',
      virtual: true,
      access: { read: ({ req }) => userHasRole(req.user, STAFF_ROLES) },
      admin: { position: 'sidebar', readOnly: true },
      hooks: { afterRead: [modelFit] },
    },
    {
      name: 'materialMappings',
      type: 'array',
      admin: { description: 'For each material option, the model material it retextures and the swatch it uses.' },
      fields: [
        { name: 'optionValue', type: 'text', required: true, maxLength: 60, admin: { description: 'The material option value, for example ivory-boucle.' } },
        { name: 'material', type: 'relationship', relationTo: 'materials', required: true },
        { name: 'slot', type: 'text', required: true, maxLength: 128, validate: slotInModel },
      ],
    },
    { name: 'layout', type: 'blocks', blocks: PRODUCT_BLOCKS, admin: { description: 'Sections under the buy box.' } },
  ],
  timestamps: true,
};
