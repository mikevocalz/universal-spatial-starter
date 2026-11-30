import type { CollectionBeforeChangeHook, CollectionConfig, Field, FieldHook, Validate } from 'payload';
import { anyOf, CONTENT_EDITORS, hasRole, isServiceAccount, serviceAccountFieldAccess, staffOrPublished } from '../access/helpers.ts';
import { isServiceAccountUser, STAFF_ROLES, userHasRole } from '../access/roles.ts';
import { PRODUCT_BLOCKS } from '../blocks/index.ts';
import { scaleMismatches } from '../models/glb.ts';
import { kebabSlug } from '../fields/slug.ts';
import { readRevalidateEnv } from '../env.ts';
import { commerceEndpoint, readMedusaStoreEnv } from '../medusa/commerce.ts';
import { revalidateProductHooks } from '../storefront/revalidate.ts';

// A product's content: the words, pictures, 3D model and page blocks a
// customer reads. Price and stock are Medusa's (ATELIER Prompt 3, section 1,
// "One owner per fact"), so this document has neither. Medusa creates and
// deletes products, so only the sync's service account may create or delete
// a document here, or write `medusaId`, `handle`, `options` and `variants`
// (apps/medusa/src/workflows/sync-products-to-payload.ts). Editors enrich the
// rest. The fields follow Medusa's Payload guide
// (https://docs.medusajs.com/resources/integrations/guides/payload, step 2g),
// with the guide's `is_from_medusa` query flag replaced by the account (law 5).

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

/** The fields Medusa owns, written only by the sync's service account. */
const SYNC_OWNED = ['medusaId', 'handle', 'options', 'variants'] as const;

/**
 * Keeps the Medusa-owned fields as stored on every update that is not the
 * sync's. Field access already drops an editor's write to them, but
 * restoring an old version skips the fallback to the stored value
 * (payload/dist/fields/hooks/beforeValidate/promise.js, `isRestoringVersion`),
 * which would empty them and cut the document loose from Medusa.
 */
const keepSyncOwned: CollectionBeforeChangeHook = ({ data, operation, originalDoc, req }) => {
  if (operation !== 'update' || !originalDoc || isServiceAccountUser(req.user)) return data;
  for (const name of SYNC_OWNED) {
    if (name in originalDoc) (data as Record<string, unknown>)[name] = (originalDoc as Record<string, unknown>)[name];
  }
  return data;
};

/** A field only the sync's service account writes; everyone else sees it read-only. */
function syncOwned(field: Field): Field {
  const admin = 'admin' in field ? field.admin : undefined;
  return {
    ...field,
    access: { create: serviceAccountFieldAccess, update: serviceAccountFieldAccess },
    admin: { ...admin, readOnly: true },
  } as Field;
}

const revalidate = revalidateProductHooks(() => readRevalidateEnv(process.env));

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
  hooks: { beforeChange: [keepSyncOwned], afterChange: [revalidate.afterChange], afterDelete: [revalidate.afterDelete] },
  // GET /payload-api/products/:id/commerce, for the Medusa panel below.
  endpoints: [commerceEndpoint(() => readMedusaStoreEnv(process.env))],
  access: {
    // Version history holds earlier published copies of pages that may since
    // have been unpublished or rewritten; only staff read it. Without this,
    // readVersions falls back to `read` and the published filter matches old
    // snapshots.
    readVersions: hasRole(STAFF_ROLES),
    create: isServiceAccount,
    // The sync reads drafts too: it creates each document as a draft.
    read: anyOf(staffOrPublished, isServiceAccount),
    update: anyOf(hasRole(CONTENT_EDITORS), isServiceAccount),
    delete: isServiceAccount,
  },
  fields: [
    {
      // Live price and stock from Medusa, read-only, with a link back to
      // Medusa Admin (Prompt 3, M3). A `ui` field stores nothing.
      name: 'medusaCommerce',
      label: 'Price and stock',
      type: 'ui',
      admin: { position: 'sidebar', components: { Field: './admin/MedusaCommercePanel.tsx#MedusaCommercePanel' } },
    },
    { name: 'title', type: 'text', required: true, maxLength: 120 },
    syncOwned(kebabSlug('handle', 'The product handle, shared with Medusa, and the last part of the product URL. Change it in Medusa.')),
    syncOwned({
      name: 'medusaId',
      label: 'Medusa product id',
      type: 'text',
      unique: true,
      index: true,
      admin: { hidden: true },
    }),
    syncOwned({
      name: 'options',
      type: 'relationship',
      relationTo: 'product-options',
      hasMany: true,
      admin: { position: 'sidebar', description: 'Copied from Medusa.' },
    }),
    // One row per Medusa variant. Editors cannot add, remove or change rows:
    // field access drops their writes to this field, so the stored rows stay.
    syncOwned({
      name: 'variants',
      type: 'array',
      admin: { description: 'Copied from Medusa. Add, remove and price variants in Medusa.' },
      fields: [
        { name: 'title', type: 'text', required: true, maxLength: 120 },
        { name: 'medusaId', label: 'Medusa variant id', type: 'text', required: true, index: true, admin: { hidden: true } },
        { name: 'optionValues', type: 'relationship', relationTo: 'option-values', hasMany: true },
      ],
    }),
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
