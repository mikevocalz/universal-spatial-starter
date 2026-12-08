import type { CollectionConfig } from 'payload';

import { anyOf, hasRole, isServiceAccount } from '../access/helpers.ts';
import { STAFF_ROLES } from '../access/roles.ts';

/** Derived Medusa projection, separate from staff-authored product drafts. */
export const CatalogTaxonomy: CollectionConfig = {
  slug: 'catalog-taxonomy',
  labels: { singular: 'Catalog taxonomy record', plural: 'Catalog taxonomy' },
  access: {
    read: anyOf(hasRole(STAFF_ROLES), isServiceAccount),
    create: isServiceAccount,
    update: isServiceAccount,
    delete: isServiceAccount,
  },
  lockDocuments: false,
  versions: false,
  timestamps: true,
  admin: {
    group: 'Catalog',
    useAsTitle: 'label',
    defaultColumns: ['label', 'kind', 'sourceId', 'updatedAt'],
    description: 'Projected from Medusa. Edit catalog taxonomy there. This does not change storefront content.',
    components: { views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } } },
  },
  fields: [
    { name: 'externalKey', type: 'text', required: true, unique: true, maxLength: 140, admin: { readOnly: true } },
    { name: 'kind', type: 'text', required: true, maxLength: 16, index: true, admin: { readOnly: true } },
    { name: 'sourceId', type: 'text', required: true, maxLength: 120, index: true, admin: { readOnly: true } },
    { name: 'label', type: 'text', required: true, maxLength: 255, admin: { readOnly: true } },
    { name: 'handle', type: 'text', maxLength: 255, admin: { readOnly: true } },
    { name: 'projection', type: 'json', required: true, admin: { readOnly: true } },
  ],
};
