import { cacheLife } from 'next/cache';
import { journalReadEnabled, storefrontJournalAuthor, storefrontJournalIndex, storefrontJournalPost } from '@acme/payload/journal/storefront';

// Anonymous public data only; never key on a staff/customer session. The app
// remains off by default until migrated and linked editorial invalidation ships.
const profile = { stale:0, revalidate:60, expire:300 } as const;
export { journalReadEnabled };
export async function journalIndex() {
  'use cache';
  cacheLife(profile);
  return storefrontJournalIndex();
}
export async function journalPost(slug: string) {
  'use cache';
  cacheLife(profile);
  return storefrontJournalPost(slug);
}
export async function journalAuthor(slug: string) {
  'use cache';
  cacheLife(profile);
  return storefrontJournalAuthor(slug);
}
