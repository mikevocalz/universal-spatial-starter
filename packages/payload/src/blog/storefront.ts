import { readJournalThread } from './comments.ts';
import { journalReadSlug, listJournalPosts, readJournalAuthor } from './public-query.ts';

export const journalReadEnabled = () => process.env.ATELIER_JOURNAL_READ === '1';

async function source() {
  if (!journalReadEnabled()) return null;
  const [{ getPayload }, { default:config }] = await Promise.all([import('payload'), import('../payload.config.ts')]);
  return getPayload({ config });
}
export async function storefrontJournalIndex() {
  const payload = await source();
  return payload ? listJournalPosts(payload, new Date()) : [];
}
export async function storefrontJournalPost(slug: string) {
  if (!journalReadSlug(slug)) return null;
  const payload = await source();
  return payload ? (await listJournalPosts(payload, new Date(), { slug }))[0] ?? null : null;
}
export async function storefrontJournalAuthor(slug: string) {
  if (!journalReadSlug(slug)) return null;
  const payload = await source();
  return payload ? readJournalAuthor(payload, slug, new Date()) : null;
}
export async function storefrontJournalThread(slug: string) {
  if (!journalReadSlug(slug)) return null;
  const payload = await source();
  return payload ? readJournalThread(payload, slug, new Date()) : null;
}
