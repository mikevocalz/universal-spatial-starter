import { cacheLife, cacheTag } from 'next/cache';
import type { Load } from '@acme/app/content/load';
import { parseStorefrontCopy } from '@acme/app/storefront/copy-model';
import type { StorefrontCopy } from '@acme/app/storefront/copy/storefront';
import { pageLoad } from '@acme/app/content/load';
import type { PageView } from '@acme/app/content/model';

// Server reads for the storefront routes that put their content in the HTML
// (docs/evidence/REDESIGN/DECISIONS-platform.md P2): Medusa over its Store API,
// Payload through its Local API in this process. Each route calls these
// inside a `'use cache'` function tagged for /api/revalidate. `undefined`
// means "not configured or did not answer": the route caches that briefly and
// the screen reads in the browser instead.

/** The Medusa Store API client for server reads, or undefined when this build has no Medusa settings. */
export async function serverCommerce() {
  const baseUrl = process.env.MEDUSA_BACKEND_URL ?? process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL;
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) return undefined;
  const { createCommerceClient } = await import('@acme/commerce/storefront/client');
  return createCommerceClient({ baseUrl, publishableKey });
}

/**
 * The published Payload page at `slug` for the web surface. `missing` when
 * nothing is published there; `error` when Payload could not be read (no
 * database in this build, or the database is down).
 */
export async function serverPage(slug: string): Promise<Load<PageView>> {
  try {
    const { canReadPayload, publishedPage } = await import('@acme/payload/storefront-read');
    if (!(await canReadPayload())) return { state: 'error' };
    const doc = await publishedPage(slug);
    return pageLoad(doc ? { state: 'ready', value: doc } : { state: 'missing' }, 'web');
  } catch (error) {
    console.warn(`[storefront] Payload page "${slug}" not read on the server: ${error instanceof Error ? error.message : String(error)}`);
    return { state: 'error' };
  }
}

/**
 * The storefront's words (Payload global `storefront-copy`, R15), cached under
 * `global:storefront-copy`; a merchant's save revalidates that tag. Undefined
 * when Payload could not be read: the screens then read it in the browser.
 */
export async function serverStorefrontCopy(): Promise<StorefrontCopy | undefined> {
  'use cache';
  cacheTag('global:storefront-copy');
  try {
    const { canReadPayload, publishedStorefrontCopy } = await import('@acme/payload/storefront-read');
    if (!(await canReadPayload())) {
      cacheLife('minutes');
      return undefined;
    }
    const doc = await publishedStorefrontCopy();
    if (!doc) {
      cacheLife('minutes');
      return undefined;
    }
    cacheLife('max');
    return parseStorefrontCopy(doc);
  } catch (error) {
    console.warn(`[storefront] storefront-copy not read on the server: ${error instanceof Error ? error.message : String(error)}`);
    cacheLife('minutes');
    return undefined;
  }
}
