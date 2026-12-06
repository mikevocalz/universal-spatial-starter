import { readRevalidateEnv } from '../env.ts';
import { revalidateProductHooks } from '../storefront/revalidate.ts';
import type { CollectionConfig } from 'payload';
import { isAdmin, hasRole, CONTENT_EDITORS, nobody } from '../access/helpers.ts';
import { kebabSlug } from '../fields/slug.ts';

// Kept out of payload.config until the corresponding migrations are verified.
// Raw endpoints never expose this collection to customers; the storefront is
// served a published, allowlisted DTO instead.
const revalidate = revalidateProductHooks(() => readRevalidateEnv(process.env), fetch, 'journal');

export const JournalAuthors: CollectionConfig = {
  slug: 'blog-authors',
  labels: { singular: 'Journal author', plural: 'Journal authors' },
  admin: {
    group: 'Editorial',
    useAsTitle: 'displayName',
    defaultColumns: ['displayName', 'kind', '_status'],
    components: { views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } } },
  },
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 30 },
  access: {
    read: hasRole(CONTENT_EDITORS),
    readVersions: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: nobody, // Unpublish attribution rather than sever article references.
  },
  hooks: { afterChange: [revalidate.afterChange], afterDelete: [revalidate.afterDelete] },
  fields: [
    { name: 'displayName', type: 'text', required: true, maxLength: 120,
      admin: { components: { Field: './admin/SemanticTextField.tsx#SemanticTextField' } } },
    kebabSlug('slug', 'Public profile address.'),
    { name: 'kind', type: 'select', required: true,
      options: [{ label: 'Person', value: 'person' }, { label: 'Organization', value: 'organization' }],
      admin: { components: { Field: './admin/SemanticSelectField.tsx#SemanticSelectField' } } },
    { name: 'displayRole', type: 'text', maxLength: 100,
      admin: { components: { Field: './admin/SemanticTextField.tsx#SemanticTextField' } } },
    { name: 'bio', type: 'textarea', maxLength: 1600,
      admin: { components: { Field: './admin/SemanticTextareaField.tsx#SemanticTextareaField' } } },
    { name: 'website', type: 'text', maxLength: 400,
      admin: { components: { Field: './admin/SemanticTextField.tsx#SemanticTextField' } },
      validate: (value: unknown) => {
        if (!value) return true;
        try {
          const url = new URL(String(value));
          if (url.protocol === 'https:' && !url.username && !url.password) return true;
        } catch { /* Invalid URL; provide an actionable field error below. */ }
        return 'Enter a public HTTPS address without credentials.';
      } },
  ],
};
