import type { CollectionBeforeChangeHook, CollectionConfig, Field } from 'payload';
import { APIError } from 'payload';
import { hasRole, MODEL_EDITORS } from '../access/helpers.ts';
import { isServiceAccountUser, STAFF_ROLES, userHasRole } from '../access/roles.ts';
import { modelUploadEndpoints, SPATIAL_MODELS_SLUG } from '../models/endpoints.ts';
import { readGlb } from '../models/glb.ts';
import { checkModelFile, MODEL_FILE_MESSAGES } from '../models/modelFile.ts';
import { bunnyMediaAfterChange, bunnyMediaAfterDelete, bunnyMediaAfterRead, bunnyMediaBeforeDelete } from '../storage/bunnyMedia.ts';

// One GLB per product. Viro loads the same file on the web product page, in the
// native configurator and in AR. Only approved models reach the storefront:
// the read rule below hides the rest from customers, and a new file sends a
// model back to review.

const vector = (name: string, label: string, defaultValue: number, description: string): Field => ({
  name,
  type: 'group',
  label,
  admin: { description },
  fields: (['x', 'y', 'z'] as const).map((axis) => ({ name: axis, type: 'number' as const, defaultValue, required: true })),
});

/** Who may approve or unapprove a model. */
export const MODEL_APPROVERS = ['admin', 'merchandiser'] as const;

const readOnlyFacts = { readOnly: true, description: 'Read from the uploaded file; never typed by hand.' } as const;

const inspectUpload: CollectionBeforeChangeHook = async ({ data, req }) => {
  const file = req.file;
  if (!file) return data;
  const check = checkModelFile(file);
  if (!check.ok) throw new APIError(MODEL_FILE_MESSAGES[check.problem], 400);
  let facts;
  try {
    facts = readGlb(file.data);
  } catch (error) {
    throw new APIError(error instanceof Error ? error.message : 'This file is not a GLB model.', 400);
  }
  data.animationClips = facts.animationClips.map((name) => ({ name }));
  data.materialSlots = facts.materialSlots.map((name) => ({ name }));
  data.boundsMm = facts.boundsMm;
  data.triangles = facts.triangles;
  // A fresh key per upload, so Bunny's edge never serves an older model from a
  // reused URL. The saved scale, placement and credit stay as they were.
  data.filename = `model-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.glb`;
  // A new file has not been looked at yet.
  data.status = 'in-review';
  return data;
};

export const SpatialModels: CollectionConfig = {
  slug: SPATIAL_MODELS_SLUG,
  labels: { singular: '3D model', plural: '3D models' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'triangles', 'updatedAt'],
    group: 'Catalog',
    components: {
      beforeList: ['./admin/SpatialModelUploadManager.tsx#SpatialModelUploadManager'],
      views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } },
    },
  },
  versions: false,
  access: {
    // Customers load approved models; every staff role sees all of them. The
    // Medusa sync's service account reads them too, so the Medusa Admin
    // product widget can tell "in review" from "missing" (Prompt 3, M3).
    read: ({ req }) => userHasRole(req.user, STAFF_ROLES) || isServiceAccountUser(req.user) || { status: { equals: 'approved' } },
    create: hasRole(MODEL_EDITORS),
    update: hasRole(MODEL_EDITORS),
    delete: hasRole(['admin', 'merchandiser']),
  },
  endpoints: modelUploadEndpoints,
  upload: {
    disableLocalStorage: true,
    // Browsers send .glb as an empty type or octet-stream; readGlb checks the bytes.
    mimeTypes: ['model/gltf-binary', 'application/octet-stream'],
  },
  hooks: {
    beforeChange: [inspectUpload],
    afterChange: [bunnyMediaAfterChange],
    afterRead: [bunnyMediaAfterRead],
    beforeDelete: [bunnyMediaBeforeDelete],
    afterDelete: [bunnyMediaAfterDelete],
  },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 120 },
    { name: 'viroPreview', type: 'ui', admin: { components: { Field: './admin/SpatialModelPreviewField.tsx#SpatialModelPreviewField' } } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'in-review',
      options: [
        { label: 'In review', value: 'in-review' },
        { label: 'Approved', value: 'approved' },
      ],
      // Designers upload and replace; approval is a catalog call, so no designer approves their own upload.
      access: { update: ({ req }) => userHasRole(req.user, MODEL_APPROVERS) },
      // A new file always goes back to review, whoever uploads it. Set here as
      // well as in inspectUpload: field access drops the collection hook's
      // value for a designer, and this hook runs after that check.
      hooks: { beforeChange: [({ req, value }) => (req.file ? 'in-review' : value)] },
      admin: { position: 'sidebar', description: 'Only approved models reach the product page, the configurator and AR. Uploading a new file sets this back to In review. Admins and merchandisers approve.' },
    },
    // Written only by the Bunny hook through the Local API (access bypassed).
    { name: 'bunnyUrl', type: 'text', access: { create: () => false, update: () => false }, admin: { readOnly: true, hidden: true } },
    {
      name: 'scale',
      type: 'number',
      required: true,
      defaultValue: 1,
      min: 0.001,
      admin: { description: 'Uniform scale applied in every scene. 1 keeps the exported size, which AR treats as metres.' },
    },
    vector('position', 'Position offset (m)', 0, 'Moves the model so it stands on the floor at the origin.'),
    vector('rotation', 'Rotation (degrees)', 0, 'Turns the model so its front faces the camera (+Z).'),
    { name: 'materialSlots', type: 'array', admin: readOnlyFacts, fields: [{ name: 'name', type: 'text' }] },
    { name: 'animationClips', type: 'array', admin: readOnlyFacts, fields: [{ name: 'name', type: 'text' }] },
    {
      name: 'boundsMm',
      label: 'Bounding box (mm)',
      type: 'group',
      admin: readOnlyFacts,
      fields: [
        { name: 'width', type: 'number' },
        { name: 'height', type: 'number' },
        { name: 'depth', type: 'number' },
      ],
    },
    { name: 'triangles', type: 'number', admin: readOnlyFacts },
    {
      name: 'credit',
      type: 'group',
      fields: [
        { name: 'author', type: 'text', maxLength: 120 },
        {
          name: 'licence',
          type: 'select',
          defaultValue: 'owned',
          options: [
            { label: 'Made for ATELIER', value: 'owned' },
            { label: 'Commissioned, rights assigned', value: 'commissioned' },
            { label: 'CC BY 4.0', value: 'cc-by-4.0' },
            { label: 'CC0', value: 'cc0' },
          ],
        },
        { name: 'sourceUrl', type: 'text', maxLength: 300 },
      ],
    },
    { name: 'notes', type: 'textarea', access: { read: ({ req }) => userHasRole(req.user, STAFF_ROLES) } },
  ],
  timestamps: true,
};
