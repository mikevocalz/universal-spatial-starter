// Published storefront content for a server that renders it: the web app's
// root and collection landings (apps/web/app/(shell)/page.tsx and
// collections/[slug]/page.tsx) read here so the hero, names and photographs
// are in the server HTML. It is the same read a signed-out shopper makes over
// REST (packages/app/content/load.ts): published only, depth 2, and access
// control enforced as for an anonymous request (`overrideAccess: false`).
//
// Payload and the config load on the first call, so importing this module
// costs a build nothing; a host without a database fails that call, and the
// caller falls back to the browser's REST read.

/** True when this host can read Payload's database (the web server, not a static export). */
export async function canReadPayload(): Promise<boolean> {
  const { hasDatabase } = await import('../env.ts');
  return hasDatabase(process.env);
}

/** The published page at `slug`, as REST returns it at depth 2, or null when none is published. */
export async function publishedPage(slug: string): Promise<Record<string, unknown> | null> {
  const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('../payload.config.ts')]);
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    depth: 2,
    limit: 1,
    draft: false,
    overrideAccess: false,
  });
  const doc: unknown = docs[0];
  return typeof doc === 'object' && doc !== null ? (doc as Record<string, unknown>) : null;
}

/** The `storefront-copy` global as an anonymous REST read returns it. */
export async function publishedStorefrontCopy(): Promise<Record<string, unknown> | null> {
  const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('../payload.config.ts')]);
  const payload = await getPayload({ config });
  const doc: unknown = await payload.findGlobal({ slug: 'storefront-copy', depth: 0, overrideAccess: false });
  return typeof doc === 'object' && doc !== null ? (doc as Record<string, unknown>) : null;
}
