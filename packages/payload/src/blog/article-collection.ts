import type { CollectionConfig } from 'payload';
import { isAdmin, nobody, hasRole, CONTENT_EDITORS } from '../access/helpers.ts';
import { kebabSlug } from '../fields/slug.ts';

// Minimum draft/read slice. This collection and the endpoint remain opt-in
// until the versioned migrations and full editorial workflow are complete.
export const JournalPosts: CollectionConfig = {
  slug: 'blog-posts',
  labels: { singular: 'Journal story', plural: 'Journal stories' },
  admin: {
    group: 'Editorial', useAsTitle: 'title', defaultColumns: ['title', 'language', '_status'],
    components: { views: { list: { Component: './admin/SemanticCollectionList.tsx#SemanticCollectionList' } } },
  },
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 50 },
  access: { read: hasRole(CONTENT_EDITORS), readVersions: isAdmin, create: isAdmin, update: isAdmin, delete: nobody },
  fields: [
    { name:'title', type:'text', maxLength:150, required:true,
      admin:{ components:{ Field:'./admin/SemanticTextField.tsx#SemanticTextField' } } },
    kebabSlug('slug','Public article address.'),
    { name:'deck', type:'text', maxLength:240,
      admin:{ components:{ Field:'./admin/SemanticTextField.tsx#SemanticTextField' } } },
    { name:'excerpt', type:'textarea', maxLength:400,
      admin:{ components:{ Field:'./admin/SemanticTextareaField.tsx#SemanticTextareaField' } } },
    { name:'language', type:'text', maxLength:40, defaultValue:'en', required:true,
      validate:(value:unknown) => typeof value === 'string' && /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(value)
        ? true : 'Use a language code such as en or es.' },
    { name:'authors', type:'relationship', relationTo:'blog-authors', hasMany:true, required:true, maxRows:12 },
    { name:'sections', type:'array', required:true, minRows:1, maxRows:80, fields:[
      { name:'heading', type:'text', maxLength:180 },
      { name:'paragraph', type:'textarea', required:true, maxLength:3200 },
    ] },
    { name:'publishedAt', type:'date', index:true, admin:{ readOnly:true } },
    { name:'contentModifiedAt', type:'date', admin:{ readOnly:true } },
  ],
  hooks: {
    beforeChange: [({ data, originalDoc }) => {
      // Never let a generic client set publication clocks. This draft-only
      // schema deliberately refuses publishing until revision approval lands.
      const { publishedAt: _publishedAt, contentModifiedAt: _contentModifiedAt, ...fields } = data;
      if (fields._status === 'published') throw new Error('Journal publishing requires the editorial approval workflow.');
      return { ...fields, publishedAt: originalDoc?.publishedAt, contentModifiedAt: originalDoc?.contentModifiedAt };
    }],
  },
};
