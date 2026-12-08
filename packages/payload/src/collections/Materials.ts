import type { CollectionConfig } from 'payload';
import { anyone, CONTENT_EDITORS, hasRole } from '../access/helpers.ts';

// The fabric and finish library. A variant option's material comes from
// here, and the 3D viewer retextures a model's material slot with its swatch
// (products.materialMappings).
export const Materials: CollectionConfig = {
  slug: 'materials',
  labels: { singular: 'Material', plural: 'Materials' },
  admin: {
    useAsTitle: 'name', defaultColumns: ['name', 'family', 'premium', 'updatedAt'], group: 'Catalog',
    components: { views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } } },
  },
  versions: false,
  access: {
    read: anyone,
    create: hasRole([...CONTENT_EDITORS, 'designer']),
    update: hasRole([...CONTENT_EDITORS, 'designer']),
    delete: hasRole(['admin']),
  },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 80 },
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      maxLength: 60,
      admin: { description: 'The material option value the catalog uses, for example ivory-boucle.' },
      validate: (value: unknown) => (typeof value === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) ? true : 'Use lowercase letters, numbers and single hyphens.'),
    },
    {
      name: 'family',
      type: 'select',
      required: true,
      options: [
        { label: 'Upholstery', value: 'upholstery' },
        { label: 'Leather', value: 'leather' },
        { label: 'Wood', value: 'wood' },
        { label: 'Stone', value: 'stone' },
        { label: 'Outdoor', value: 'outdoor' },
      ],
    },
    {
      name: 'swatch',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'A seamless 1:1 tile. Teak and outdoor weave have no tile yet; the swatch chip shows the name until one is uploaded.' },
    },
    { name: 'care', type: 'textarea', maxLength: 600 },
    {
      // W9: a Studio+ finish. Anyone may preview it and buy a piece in it;
      // saving it into a room project needs Studio+ (RoomProjects checkRoom).
      name: 'premium',
      label: 'Studio+ finish',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: { position: 'sidebar', components: { Field: './admin/SemanticCheckboxField.tsx#SemanticCheckboxField' }, description: 'Customers without Studio+ can preview this finish and buy it, but not save it to a room.' },
    },
  ],
  timestamps: true,
};
