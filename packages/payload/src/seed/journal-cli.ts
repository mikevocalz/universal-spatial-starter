import { createPayloadRequest, getPayload } from 'payload';
import config from '../payload.config.ts';
import { approveJournalRevision } from '../blog/editorial.ts';
import { journalAuthor, journalStories } from './journal-stories.ts';

if (process.env.ATELIER_JOURNAL_READ !== '1' || process.env.ATELIER_DEMO_STORE !== 'true') throw new Error('Enable the demo store and the Journal before seeding sample stories.');
const payload = await getPayload({ config });
try {
  const publisher = (await payload.find({ collection: 'users', overrideAccess: true, where: { role: { equals: 'admin' } }, limit: 1, depth: 0 })).docs[0];
  if (!publisher) throw new Error('Create a staff publisher before seeding the Journal.');
  const user = { ...publisher, collection: 'users' as const };
  const existingAuthor = (await payload.find({ collection: 'blog-authors', user, where: { slug: { equals: journalAuthor.slug } }, depth: 0, draft: true, limit: 1 })).docs[0];
  const author = existingAuthor ?? await payload.create({ collection: 'blog-authors', user, data: { ...journalAuthor, _status: 'published' } });
  if (author._status !== 'published') throw new Error('The Atelier Studio byline has an unpublished revision.');
  for (const { photo, ...story } of journalStories) {
    const existing = await payload.find({ collection: 'blog-posts', user, where: { slug: { equals: story.slug } }, draft: true, depth: 0, limit: 1 });
    if (existing.docs.length) continue;
    const cover = (await payload.find({ collection: 'media', where: { starterAsset: { equals: photo } }, depth: 0, limit: 1 })).docs[0];
    if (!cover) throw new Error('Seed the catalog photograph ' + photo + ' first.');
    const post = await payload.create({ collection: 'blog-posts', draft: true, user, data: { ...story, language: 'en', authors: [author.id], cover: cover.id } });
    const req = await createPayloadRequest({ payload, user });
    req.routeParams = { id: String(post.id) };
    const approved = await approveJournalRevision.handler(req);
    if (!approved.ok) throw new Error('The publisher could not approve ' + story.slug);
    await payload.update({ collection: 'blog-posts', id: post.id, user, data: { _status: 'published' } });
    console.log('Published ' + story.slug);
  }
} finally { await payload.destroy(); }
