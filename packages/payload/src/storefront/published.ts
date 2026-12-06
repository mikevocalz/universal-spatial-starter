// Anonymous CMS content for the web prerender. Relationship reads use public access too.
export async function publishedDocument(collection: 'pages' | 'products', key: string) {
  const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('../payload.config.ts')]);
  const payload = await getPayload({ config });
  const field = collection === 'pages' ? 'slug' : 'handle';
  const result = await payload.find({ collection, limit: 1, depth: 2, draft: false, overrideAccess: false,
    where: { and: [{ [field]: { equals: key } }, { _status: { equals: 'published' } }] } });
  return result.docs[0];
}
