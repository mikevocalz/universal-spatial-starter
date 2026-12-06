// Anonymous CMS content for the web prerender. Relationship reads use public access too.
export async function publishedDocument(collection: 'pages' | 'products', key: string) {
  const payload = await publicSource();
  const field = collection === 'pages' ? 'slug' : 'handle';
  const result = await payload.find({ collection, limit: 1, depth: 2, draft: false, overrideAccess: false,
    where: { and: [{ [field]: { equals: key } }, { _status: { equals: 'published' } }] } });
  return result.docs[0];
}

async function publicSource() {
  const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('../payload.config.ts')]);
  return getPayload({ config });
}

export async function publishedCatalogStart(limit: number) {
  const payload = await publicSource();
  const scope = { collection: 'products', overrideAccess: false, where: { _status: { equals: 'published' } } } as const;
  const [page, facets] = await Promise.all([
    payload.find({ ...scope, draft: false, depth: 2, limit, sort: ['-createdAt', '-id'],
      select: { handle: true, title: true, medusaId: true, gallery: true, variants: true, options: true, materials: true } }),
    payload.findDistinct({ ...scope, field: 'category', depth: 0, sort: 'category' }),
  ]);
  const categories = facets.values.flatMap(({ category }) => typeof category === 'string' && category
    ? [{ id: category, name: category.charAt(0).toUpperCase() + category.slice(1) }] : []);
  return { docs: page.docs, categories, total: page.totalDocs, nextOffset: page.hasNextPage ? limit : null };
}
