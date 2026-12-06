// Runs against a disposable loopback database only. No app config, paid
// provider, credentials from .env or shared data. Covers the editorial
// workflow, the public read path and article discussions end to end.
import assert from 'node:assert/strict';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { buildConfig, createPayloadRequest, getPayload, type CollectionConfig, type Endpoint, type PayloadRequest } from 'payload';
import { JournalPosts } from './article-collection.ts';
import { JournalAuthors } from './author-collection.ts';
import { JournalComments, readJournalThread } from './comments.ts';
import { projectJournalAuthor } from './public-projection.ts';
import { listJournalPosts, readJournalAuthor } from './public-query.ts';

const database = new URL(process.env.JOURNAL_FIXTURE_DATABASE_URL ?? 'postgres://127.0.0.1:5432/journal_fixture');
if (database.hostname !== '127.0.0.1' || database.pathname !== '/journal_fixture' || database.search) {
  throw new Error('Use an isolated loopback database named journal_fixture.');
}
const users: CollectionConfig = { slug: 'users', auth: true, fields: [{ name: 'role', type: 'text' }, { name: 'name', type: 'text' }] };
const config = buildConfig({
  secret: 'fixture-only-not-a-production-secret',
  admin: { user: 'users' },
  collections: [users, JournalAuthors, JournalPosts, JournalComments],
  db: postgresAdapter({ pool: { connectionString: database.href }, push: true, schemaName: 'payload' }),
  typescript: { autoGenerate: false },
});
const payload = await getPayload({ config });
const report: string[] = [];

type Actor = NonNullable<PayloadRequest['user']>;
async function call(endpoint: Endpoint, user: Actor | null, routeParams: Record<string, string>, body?: unknown) {
  const req: PayloadRequest = await createPayloadRequest({ payload });
  req.user = user ?? null;
  req.routeParams = routeParams;
  req.json = async () => body;
  const response = await endpoint.handler(req);
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}
const endpoint = (collection: CollectionConfig, path: string, method: string) => {
  const found = (collection.endpoints || []).find((item) => item.path === path && item.method === method);
  assert.ok(found, `${method} ${path}`);
  return found;
};

try {
  const createUser = async (role: 'admin' | 'customer', name: string) => {
    const result = await payload.create({ collection: 'users', overrideAccess: true,
      data: { role, name, email: `${name.split(' ')[0]!.toLowerCase()}@example.invalid`, password: 'fixture-only-password' } });
    return { ...result, collection: 'users' } as Actor;
  };
  const admin = await createUser('admin', 'Edda Admin');
  const customer = await createUser('customer', 'Ana María López');
  const other = await createUser('customer', 'Ben Reader');

  // Authors: drafts stay private, customers cannot read or edit.
  const author = await payload.create({ collection: 'blog-authors', draft: true, overrideAccess: false, user: admin,
    data: { slug: 'atelier-fixture', displayName: 'Atelier editorial', kind: 'organization', bio: 'Fixture only.' } });
  assert.equal(projectJournalAuthor(author), null);
  await assert.rejects(payload.find({ collection: 'blog-authors', draft: true, overrideAccess: false, user: customer }));
  await assert.rejects(payload.update({ collection: 'blog-authors', id: author.id, overrideAccess: false, user: customer, data: { displayName: 'x' } }));
  await payload.update({ collection: 'blog-authors', id: author.id, overrideAccess: false, user: admin, data: { _status: 'published' } });
  report.push('authors: drafts private, customers denied, admin publishes');

  // Stories: no publishing without approving the exact revision.
  const post = await payload.create({ collection: 'blog-posts', draft: true, overrideAccess: false, user: admin,
    data: { slug: 'reading-fixture', title: 'Fixture story', language: 'en', authors: [author.id],
      sections: [{ paragraph: 'A story saved only in the disposable test database.' }],
      publishedAt: '2000-01-01T00:00:00Z', approvedFingerprint: 'forged' } });
  const now = () => new Date(Date.now() + 1000);
  assert.deepEqual(await listJournalPosts(payload, now()), []);
  await assert.rejects(payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin,
    data: { _status: 'published' } }), /Approve this revision/);
  const approve = endpoint(JournalPosts, '/:id/approve', 'post');
  assert.equal((await call(approve, customer, { id: String(post.id) })).status, 403);
  assert.equal((await call(approve, admin, { id: String(post.id) })).status, 200);
  // An edit after approval invalidates it.
  await payload.update({ collection: 'blog-posts', id: post.id, draft: true, overrideAccess: false, user: admin,
    data: { title: 'Fixture story, revised' } });
  await assert.rejects(payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin,
    data: { _status: 'published' } }), /Approve this revision/);
  assert.equal((await call(approve, admin, { id: String(post.id) })).status, 200);
  const published = await payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin,
    data: { _status: 'published', publishedAt: '1999-01-01T00:00:00Z' } });
  assert.equal(published._status, 'published');
  const firstPublishedAt = String(published.publishedAt);
  assert.ok(Date.parse(firstPublishedAt) > Date.parse('2026-01-01'), 'server sets the first publication time');
  assert.equal(published.contentModifiedAt ?? null, null);
  report.push('stories: publish refused until approved, edit after approval re-locks, clocks server-owned');

  // A draft edit leaves the published story intact for readers.
  await payload.update({ collection: 'blog-posts', id: post.id, draft: true, overrideAccess: false, user: admin,
    data: { title: 'Unreleased headline' } });
  const live = await listJournalPosts(payload, now());
  assert.equal(live[0]?.title, 'Fixture story, revised');
  assert.equal(live[0]?.publishedAt, new Date(firstPublishedAt).toISOString());
  assert.deepEqual(await listJournalPosts(payload, now(), { slug: 'draft-not-found' }), []);
  // Republishing keeps the first date and stamps the content revision date.
  assert.equal((await call(approve, admin, { id: String(post.id) })).status, 200);
  const republished = await payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin,
    data: { _status: 'published' } });
  assert.equal(String(republished.publishedAt), firstPublishedAt);
  assert.ok(republished.contentModifiedAt && Date.parse(String(republished.contentModifiedAt)) >= Date.parse(firstPublishedAt));
  assert.equal((await listJournalPosts(payload, now()))[0]?.title, 'Unreleased headline');
  const archive = await readJournalAuthor(payload, 'atelier-fixture', now());
  assert.equal(archive?.author.name, 'Atelier editorial');
  assert.equal(archive?.stories[0]?.slug, 'reading-fixture');
  report.push('reading: published snapshot survives draft edits, republish keeps first date, author archive resolves');

  // Discussions.
  const read = endpoint(JournalComments, '/thread/:slug', 'get');
  const write = endpoint(JournalComments, '/thread/:slug', 'post');
  const slug = { slug: 'reading-fixture' };
  assert.equal((await call(write, null, slug, { text: 'Hi', requestId: 'anon-0001' })).status, 401);
  assert.equal((await call(write, customer, { slug: 'unknown-story' }, { text: 'Hi', requestId: 'missing-01' })).status, 404);
  assert.equal((await call(write, customer, slug, { text: '   ', requestId: 'empty-0001' })).status, 400);
  assert.equal((await call(write, customer, slug, { text: 'Hi', requestId: 'spoof-0001', author: other.id })).status, 400);
  assert.equal((await call(write, customer, slug, { gifSlug: 'happy-dance', requestId: 'gif-000001' })).status, 400);
  const root = await call(write, customer, slug, { text: 'Lovely oak.', requestId: 'root-00001' });
  assert.equal(root.status, 201);
  const retry = await call(write, customer, slug, { text: 'Lovely oak.', requestId: 'root-00001' });
  assert.deepEqual(retry.body, { id: root.body.id, repeated: true });
  const reply = await call(write, other, slug, { text: 'Agreed.', parentId: root.body.id, requestId: 'reply-0001' });
  assert.equal(reply.status, 201);
  const nested = await call(write, customer, slug, { text: 'Thanks!', parentId: reply.body.id, requestId: 'nest-00001' });
  assert.equal(nested.status, 201);
  const third = await call(write, other, slug, { text: 'Too deep', parentId: nested.body.id, requestId: 'deep-00001' });
  assert.equal(third.body.reason, 'maximum-depth');
  const thread = await call(read, null, slug);
  const comments = thread.body.comments as { id: string; depth: number; author: { name: string } }[];
  assert.deepEqual(comments.map((c) => [c.depth, c.author.name]), [[0, 'Ana'], [1, 'Ben'], [2, 'Ana']]);
  assert.doesNotMatch(JSON.stringify(thread.body), /example\.invalid|López|customer|requestId/);
  // Raw collection access stays closed to readers.
  await assert.rejects(payload.find({ collection: 'blog-comments', overrideAccess: false, user: customer }));
  await assert.rejects(payload.create({ collection: 'blog-comments', overrideAccess: false, user: customer,
    data: { post: post.id, author: customer.id, depth: 0, body: 'raw', requestId: 'raw-000001' } }));
  // Hiding a comment hides its replies; locking stops new comments.
  await payload.update({ collection: 'blog-comments', id: String(reply.body.id), overrideAccess: false, user: admin, data: { hidden: true } });
  assert.deepEqual((await readJournalThread(payload, 'reading-fixture', now()))?.comments.map((c) => c.id), [root.body.id]);
  assert.equal((await call(write, customer, slug, { text: 'Reply to hidden', parentId: reply.body.id, requestId: 'hide-00001' })).body.reason, 'invalid-parent');
  await payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin, data: { discussionLocked: true } });
  assert.equal((await call(write, customer, slug, { text: 'Late', requestId: 'lock-00001' })).status, 423);
  report.push('discussion: sign-in required, server-derived depth stops at 2, retries idempotent, first names only, hide cascades, lock holds');

  // An editor Apply changes only marks: the published snapshot remains
  // unchanged until that exact formatting revision is explicitly approved.
  const paragraph = 'A story saved only in the disposable test database.';
  const inlineFormat = { version: 1, runs: [{ text: paragraph, marks: 1 }] };
  assert.equal((await listJournalPosts(payload, now()))[0]?.body[0]?.inlineFormat, undefined);
  const formatted = await payload.update({ collection: 'blog-posts', id: post.id, draft: true, overrideAccess: false, user: admin,
    data: { sections: [{ paragraph, inlineFormat }] } });
  assert.deepEqual((formatted.sections as { inlineFormat?: unknown }[])[0]?.inlineFormat, inlineFormat);
  const reloaded = await payload.findByID({ collection:'blog-posts', id:post.id, draft:true, overrideAccess:false, user:admin });
  assert.deepEqual((reloaded.sections as { inlineFormat?: unknown }[])[0]?.inlineFormat, inlineFormat);
  assert.equal((await listJournalPosts(payload, now()))[0]?.body[0]?.inlineFormat, undefined);
  await assert.rejects(payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin,
    data: { _status: 'published' } }), /Approve this revision/);
  assert.equal((await call(approve, admin, { id: String(post.id) })).status, 200);
  await payload.update({ collection: 'blog-posts', id: post.id, overrideAccess: false, user: admin, data:{ _status:'published' } });
  assert.deepEqual((await listJournalPosts(payload, now()))[0]?.body[0]?.inlineFormat, inlineFormat);
  const malformed = await payload.update({ collection:'blog-posts', id:post.id, draft:true, overrideAccess:false, user:admin,
    data:{ sections:[{ paragraph, inlineFormat:{ version:1, runs:[{ text:'A different paragraph', marks:1 }] } }] } });
  assert.equal((malformed.sections as { inlineFormat?: unknown }[])[0]?.inlineFormat ?? null, null);
  assert.deepEqual((await listJournalPosts(payload, now()))[0]?.body[0]?.inlineFormat, inlineFormat);
  report.push('journal formatting: validated sibling persists and reloads, approval binds marks, published snapshot isolated');

  process.stdout.write(`${report.map((line) => `ok - ${line}`).join('\n')}\n`);
} finally {
  await payload.destroy();
}
