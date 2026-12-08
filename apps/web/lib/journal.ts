import { cacheLife, cacheTag } from 'next/cache';
import { journalReadEnabled as readEnabled, storefrontJournalAuthor, storefrontJournalIndex, storefrontJournalPost, storefrontJournalThread } from '@acme/payload/journal/storefront';

// Anonymous public data only; never key on a staff/customer session. The app
// remains off by default until migrated and linked editorial invalidation ships.
const profile = { stale: 0, revalidate: 60, expire: 300 } as const;
export function journalReadEnabled() {
  return readEnabled();
}
export async function journalIndex() {
  'use cache';
  cacheTag('journal:index');
  cacheLife('minutes');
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
export async function journalThread(slug: string) {
  'use cache';
  cacheLife({ stale: 0, revalidate: 15, expire: 60 });
  return storefrontJournalThread(slug);
}
