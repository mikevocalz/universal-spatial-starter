// Tells the storefront which cached product pages to drop when a product's
// published content changes (ATELIER Prompt 3, M5). The storefront's route
// takes `POST <STOREFRONT_REVALIDATE_URL>` with `x-revalidate-secret` and
// `{ "tags": [...] }`; product pages are tagged `product:<handle>` and the
// listings `products`.
import { waitUntil } from '@vercel/functions';
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload';
import type { RevalidateEnv } from '../env.ts';

/** How long one revalidation request may take before it is given up. */
export const REVALIDATE_TIMEOUT_MS = 3_000;

/** Every product listing is cached under this tag. */
export const PRODUCTS_TAG = 'products';

/** The parts of a product document the tags depend on. */
export interface ProductState {
  handle?: unknown;
  _status?: unknown;
}

const isPublished = (doc: ProductState | null | undefined) => doc?._status === 'published';

function tagsFor(...docs: (ProductState | null | undefined)[]): string[] {
  const handles = new Set<string>();
  for (const doc of docs) {
    if (typeof doc?.handle === 'string' && doc.handle !== '') handles.add(doc.handle);
  }
  return [...[...handles].map((handle) => `product:${handle}`), PRODUCTS_TAG];
}

/**
 * The tags a save invalidates, or `undefined` when the storefront could not
 * have shown the change: a draft saved over a draft. Publishing, changing a
 * published product, and unpublishing all count, and a handle change drops
 * the old page too. A draft saved over a published product also counts,
 * because the hook cannot tell it from an unpublish (both arrive as
 * `_status: 'draft'`); the extra revalidation only re-reads unchanged content.
 */
export function tagsForChange(doc: ProductState, previousDoc: ProductState | null | undefined): string[] | undefined {
  if (!isPublished(doc) && !isPublished(previousDoc)) return undefined;
  return tagsFor(doc, previousDoc);
}

/** The tags a delete invalidates: always, whatever the status, since a list may still hold it. */
export function tagsForDelete(doc: ProductState): string[] {
  return tagsFor(doc);
}

/** The request the storefront's route expects. */
export function revalidateRequest(env: RevalidateEnv, tags: readonly string[]): { url: string; init: RequestInit } {
  return {
    url: env.url,
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-revalidate-secret': env.secret },
      body: JSON.stringify({ tags }),
      // The secret is a custom header; a redirect to another origin would carry it there.
      redirect: 'error',
      signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
    },
  };
}

type Logger = Pick<PayloadRequest['payload']['logger'], 'warn'>;

/**
 * Sends one revalidation. Never throws: a storefront that is down or slow
 * costs a stale page until its cache expires, never a failed save. The
 * warning names the URL and status, never the secret.
 */
export async function sendRevalidation(env: RevalidateEnv, tags: readonly string[], fetchImpl: typeof fetch, logger: Logger): Promise<void> {
  const { url, init } = revalidateRequest(env, tags);
  try {
    const response = await fetchImpl(url, init);
    if (!response.ok) logger.warn({ url, status: response.status, tags }, 'storefront revalidation refused');
  } catch (error) {
    logger.warn({ url, tags, reason: error instanceof Error ? error.name : 'unknown' }, 'storefront revalidation failed');
  }
}

/** Revalidations still in flight. Tests wait on {@link settledRevalidations}. */
const pending = new Set<Promise<void>>();

export const settledRevalidations = async (): Promise<void> => {
  await Promise.all([...pending]);
};

/** `afterChange` and `afterDelete` hooks for the products collection. */
export function revalidateProductHooks(
  readEnv: () => RevalidateEnv | undefined,
  fetchImpl: typeof fetch = fetch,
): { afterChange: CollectionAfterChangeHook; afterDelete: CollectionAfterDeleteHook } {
  return revalidateHooks(readEnv, {
    change: (doc, previousDoc) => tagsForChange(doc as ProductState, previousDoc as ProductState | undefined),
    remove: (doc) => tagsForDelete(doc as ProductState),
  }, fetchImpl);
}

/** The parts of a page document the tags depend on. */
export interface PageState {
  slug?: unknown;
  _status?: unknown;
}

function pageTags(...docs: (PageState | null | undefined)[]): string[] {
  const slugs = new Set<string>();
  for (const doc of docs) {
    if (typeof doc?.slug === 'string' && doc.slug !== '') slugs.add(doc.slug);
  }
  return [...slugs].map((slug) => `page:${slug}`);
}

/**
 * The tags a page save invalidates: `page:<slug>`, which the storefront home
 * (`page:home`) and each collection landing (`page:collection-<handle>`) are
 * cached under. The same publish rules as products: a draft over a draft
 * changes nothing a shopper sees, and a slug change drops the old page too.
 */
export function pageTagsForChange(doc: PageState, previousDoc: PageState | null | undefined): string[] | undefined {
  if (!isPublished(doc) && !isPublished(previousDoc)) return undefined;
  const tags = pageTags(doc, previousDoc);
  return tags.length > 0 ? tags : undefined;
}

export function pageTagsForDelete(doc: PageState): string[] | undefined {
  const tags = pageTags(doc);
  return tags.length > 0 ? tags : undefined;
}

/** `afterChange` and `afterDelete` hooks for the pages collection, so a merchant's publish shows without a rebuild. */
export function revalidatePageHooks(
  readEnv: () => RevalidateEnv | undefined,
  fetchImpl: typeof fetch = fetch,
): { afterChange: CollectionAfterChangeHook; afterDelete: CollectionAfterDeleteHook } {
  return revalidateHooks(readEnv, {
    change: (doc, previousDoc) => pageTagsForChange(doc as PageState, previousDoc as PageState | undefined),
    remove: (doc) => pageTagsForDelete(doc as PageState),
  }, fetchImpl);
}

/**
 * The shared hook pair. Payload has no after-commit callback:
 * `commitTransaction` (payload/dist/utilities/commitTransaction.js) commits
 * and runs only its own file operations, and collection hooks run inside the
 * operation before it (payload/dist/collections/operations/updateByID.js,
 * `commitTransaction` after `updateDocument`). So the request is started
 * without being awaited and may reach the storefront just before the commit
 * lands. That is safe because the route only marks tags stale; the page is
 * rebuilt on its next visit, after the commit. `waitUntil` keeps a Vercel
 * Function alive until the request settles and does nothing elsewhere.
 */
function revalidateHooks(
  readEnv: () => RevalidateEnv | undefined,
  tags: { change: (doc: unknown, previousDoc: unknown) => string[] | undefined; remove: (doc: unknown) => string[] | undefined },
  fetchImpl: typeof fetch,
): { afterChange: CollectionAfterChangeHook; afterDelete: CollectionAfterDeleteHook } {
  const schedule = (req: PayloadRequest, list: string[] | undefined): void => revalidateTags(req, list, readEnv, fetchImpl);
  return {
    afterChange: ({ doc, previousDoc, req }) => {
      schedule(req, tags.change(doc, previousDoc));
      return doc;
    },
    afterDelete: ({ doc, req }) => {
      schedule(req, tags.remove(doc));
      return doc;
    },
  };
}

/**
 * Marks `list` stale on the storefront, started without being awaited (see
 * revalidateHooks). Also used by globals, which have no delete.
 */
export function revalidateTags(
  req: PayloadRequest,
  list: string[] | undefined,
  readEnv: () => RevalidateEnv | undefined,
  fetchImpl: typeof fetch = fetch,
): void {
  if (list === undefined || req.context.disableRevalidate === true) return;
  let env: RevalidateEnv | undefined;
  try {
    env = readEnv();
  } catch (error) {
    // readServerEnv refused this at start-up already; this only guards a changed process.env.
    req.payload.logger.warn({ reason: error instanceof Error ? error.message : 'unknown' }, 'storefront revalidation skipped');
    return;
  }
  if (env === undefined) return;
  const run = sendRevalidation(env, list, fetchImpl, req.payload.logger);
  pending.add(run);
  void run.finally(() => pending.delete(run));
  waitUntil(run);
}
