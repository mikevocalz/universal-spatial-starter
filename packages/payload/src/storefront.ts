// Server-side storefront reads for hosts that run Payload in process (the
// Next.js web app). They read as an anonymous customer, through the same
// access rules as `GET /payload-api/pages` and `/products`, so a draft or an
// unapproved 3D model never reaches a page this way either.
import { getPayload } from 'payload';
import config from './payload.config.ts';

/** Two levels populate a bento's photographs and a product rail's products. */
const DEPTH = 2;

async function client() {
  return await getPayload({ config });
}

/** The published page at `slug`, or null. */
export async function findPublishedPage(slug: string): Promise<Record<string, unknown> | null> {
  const payload = await client();
  const { docs } = await payload.find({ collection: 'pages' as never, where: { slug: { equals: slug } }, limit: 1, depth: DEPTH, draft: false, overrideAccess: false, user: null });
  return (docs[0] as Record<string, unknown> | undefined) ?? null;
}

/** The published product with this handle, or null. */
export async function findPublishedProduct(handle: string): Promise<Record<string, unknown> | null> {
  const payload = await client();
  const { docs } = await payload.find({ collection: 'products' as never, where: { handle: { equals: handle } }, limit: 1, depth: DEPTH, draft: false, overrideAccess: false, user: null });
  return (docs[0] as Record<string, unknown> | undefined) ?? null;
}
