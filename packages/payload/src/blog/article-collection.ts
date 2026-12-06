import { readRevalidateEnv } from '../env.ts';
import { revalidateProductHooks } from '../storefront/revalidate.ts';
import type { CollectionConfig } from 'payload';
import { adminOnlyFieldAccess, isAdmin, nobody, hasRole, CONTENT_EDITORS } from '../access/helpers.ts';
import { kebabSlug } from '../fields/slug.ts';
import { journalAssistEndpoint } from './ai-assist.ts';
import { normalizeJournalInlineFormat } from './inline-format.ts';
import { approveJournalRevision, journalPublishGate } from './editorial.ts';

// Journal stories. Editors save drafts; a publisher approves one revision and
// can publish only that revision (editorial.ts). Any later edit needs a new
// approval. The storefront reads published snapshots through public-query.ts.
const revalidate = revalidateProductHooks(() => readRevalidateEnv(process.env), fetch, 'journal');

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
    { name:'cover', label:'Cover photograph', type:'upload', relationTo:'media', filterOptions:{ mimeType:{ contains:'image/' } } },
    { name:'language', type:'text', maxLength:40, defaultValue:'en', required:true,
      validate:(value:unknown) => typeof value === 'string' && /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(value)
        ? true : 'Use a language code such as en or es.' },
    { name:'authors', type:'relationship', relationTo:'blog-authors', hasMany:true, required:true, maxRows:12 },
    { name:'sections', type:'array', required:true, minRows:1, maxRows:80, fields:[
      { name:'heading', type:'text', maxLength:180 },
      { name:'paragraph', type:'textarea', required:true, maxLength:3200,
        admin:{ components:{ Field:'./admin/JournalParagraphField.tsx#JournalParagraphField' } } },
      { name:'inlineFormat', type:'json', interfaceName:'JournalParagraphFormat', admin:{ hidden:true },
        jsonSchema:{ uri:'https://atelier.invalid/schema/journal-paragraph-format', fileMatch:[], schema:{
          type:'object', additionalProperties:false, required:['version','runs'],
          properties:{ version:{ type:'integer', enum:[1] }, runs:{ type:'array', minItems:1, maxItems:512,
            items:{ type:'object', additionalProperties:false, required:['text','marks'], properties:{
              text:{ type:'string', minLength:1, maxLength:3200 }, marks:{ type:'integer', minimum:0, maximum:7 },
            } },
          } },
        } },
        hooks:{ beforeValidate:[({ value, siblingData }) => normalizeJournalInlineFormat(siblingData?.paragraph, value)] },
      },
    ] },
    { name:'publishedAt', type:'date', index:true, admin:{ readOnly:true } },
    { name:'contentModifiedAt', type:'date', admin:{ readOnly:true } },
    { name:'approvedFingerprint', type:'text', maxLength:64, access:{ read:adminOnlyFieldAccess }, admin:{ hidden:true } },
    { name:'discussionLocked', type:'checkbox', defaultValue:false,
      admin:{ description:'Close comments on this story. Existing comments stay visible.' } },
  ],
  endpoints: [approveJournalRevision, journalAssistEndpoint],
  hooks: { beforeChange: [journalPublishGate], afterChange: [revalidate.afterChange], afterDelete: [revalidate.afterDelete] },
};
