import type { Payload, Where } from 'payload';
import { projectJournalArticle, projectJournalAuthor } from './public-projection.ts';

export function journalReadSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

const limit = 12;
export async function listJournalPosts(payload: Payload, now: Date, filter: { slug?: string; authorId?: number | string } = {}) {
  if (filter.slug !== undefined && !journalReadSlug(filter.slug)) return [];
  const and: Where[] = [
    { _status: { equals:'published' } },
    { publishedAt: { less_than_equal:now.toISOString() } },
  ];
  if (filter.slug !== undefined) and.push({ slug:{ equals:filter.slug } });
  if (filter.authorId !== undefined) and.push({ authors:{ contains:filter.authorId } });
  const result = await payload.find({
    collection:'blog-posts', draft:false, overrideAccess:true, depth:1,
    limit:filter.slug ? 1 : limit,
    sort:['-publishedAt','-id'],
    where:{ and },
    select:{ _status:true, slug:true, title:true, language:true, publishedAt:true, contentModifiedAt:true,
      authors:true, cover:true, sections:true, deck:true, excerpt:true },
  });
  return result.docs.flatMap(row => {
    const story = projectJournalArticle(row, now);
    return story ? [story] : [];
  });
}

export async function readJournalAuthor(payload: Payload, slug: string, now: Date) {
  if (!journalReadSlug(slug)) return null;
  const rows = await payload.find({
    collection:'blog-authors', draft:false, overrideAccess:true, depth:0, limit:1,
    where:{ and:[{ _status:{ equals:'published' } }, { slug:{ equals:slug } }] },
    select:{ _status:true, slug:true, displayName:true, displayRole:true, kind:true, bio:true, website:true },
  });
  const row = rows.docs[0];
  const author = projectJournalAuthor(row);
  return row && author ? { author, stories: await listJournalPosts(payload, now, { authorId:row.id }) } : null;
}
