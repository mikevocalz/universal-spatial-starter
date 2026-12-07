import { HomeJournal } from '../../../components/journal/JournalRead';
import { journalIndex, journalReadEnabled } from '../../../lib/journal';
import { readDatabaseUrl } from '@acme/payload/env';
import { cacheLife, cacheTag } from 'next/cache';
import { HomeScreen } from '@acme/app/screens/roots/HomeScreen';
import { homeFromDocument } from '@acme/app/screens/roots/home-model';
import { homeOffer } from '@acme/app/screens/roots/home-offer';
import { catalogProductDetail } from '@acme/app/storefront/product-detail';

async function publishedHome() {
  'use cache';
  cacheLife('hours');
  cacheTag('products', 'page:home');
  const demoMode = process.env.ATELIER_DEMO_STORE === 'true';
  if (!readDatabaseUrl(process.env) || (!demoMode && process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY)) return undefined;
  try {
    const { publishedDocument } = await import('@acme/payload/storefront/published');
    const doc = await publishedDocument('pages', 'home');
    if (!doc) return undefined;
    const result = await homeFromDocument({ state: 'ready', value: doc }, 'web', async (_handle, embedded) => {
      const detail = embedded && catalogProductDetail(embedded, 'web', demoMode);
      if (!detail) throw new Error('Unpopulated featured product');
      return homeOffer(detail);
    });
    if (result.state === 'ready' && !result.value.incompleteFeaturedProducts) return result;
  } catch {
    // The shared screen can still read the published catalog if the build cannot reach it.
  }
  return undefined;
}

export default async function Page() {
  const [home, stories] = await Promise.all([publishedHome(), journalReadEnabled() ? journalIndex().catch(() => []) : []]);
  return <><HomeScreen initial={home} /><HomeJournal stories={stories} /></>;
}
