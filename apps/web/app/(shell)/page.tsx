import type { Metadata } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { Suspense } from 'react';
import type { Load } from '@acme/app/content/load';
import { BookSkeleton } from '@acme/app/storefront/book/parts';
import { HomeScreen } from '@acme/app/screens/roots/HomeScreen';
import { homeOffer, resolveHome, type HomeView } from '@acme/app/screens/roots/home-model';
import { StorefrontCopyProvider } from '@acme/app/storefront/storefront-copy';
import { serverCommerce, serverPage, serverStorefrontCopy } from '../../lib/storefront-server';

export const metadata: Metadata = { title: { absolute: 'ATELIER | Furniture & Interiors' } };

/**
 * The storefront home: the published Payload page `home`, its featured
 * pieces resolved against Medusa, cached under `page:home` (Payload's pages
 * hook) and `products` (Medusa's product subscriber), so a merchant's publish
 * shows on the next visit without a rebuild. This replaces the browser-only
 * read W5 D4 chose for this route (docs/evidence/W5/DECISIONS.md D4, amended
 * in docs/evidence/REDESIGN/DECISIONS-platform.md P2): the hero, the piece
 * names, prices and first photographs are in the server HTML. A read that
 * fails (no database or Medusa at build time) is cached for minutes only, and
 * the screen reads in the browser meanwhile.
 */
async function cachedHome(): Promise<Load<HomeView> | undefined> {
  'use cache';
  cacheTag('page:home', 'products');
  const [page, commerce] = await Promise.all([serverPage('home'), serverCommerce()]);
  if (page.state === 'error' || !commerce) {
    cacheLife('minutes');
    return undefined;
  }
  const home = await resolveHome(page, async (handle) => {
    const product = await commerce.products.byHandle(handle);
    return product ? homeOffer(product, 'web') : null;
  });
  // A missing page or a featured piece Medusa did not answer for: retry soon.
  if (home.state === 'ready' && !home.value.incompleteFeaturedProducts) cacheLife('max');
  else cacheLife('minutes');
  return home;
}

export default function Page() {
  return <Suspense fallback={<BookSkeleton variant="home" />}><HomeRoute /></Suspense>;
}

async function HomeRoute() {
  const [initial, copy] = await Promise.all([cachedHome(), serverStorefrontCopy()]);
  return <StorefrontCopyProvider copy={copy}><HomeScreen initial={initial} /></StorefrontCopyProvider>;
}
