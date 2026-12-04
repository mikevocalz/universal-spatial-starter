// Explicitly run against a disposable loopback database. No app config, paid
// provider integration, credentials from .env, or editorial publication.
import assert from 'node:assert/strict';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { buildConfig, getPayload, type CollectionConfig } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import { JournalPosts } from './article-collection.ts';
import { listJournalPosts, readJournalAuthor } from './public-query.ts';
import { JournalAuthors } from './author-collection.ts';
import { projectJournalAuthor } from './public-projection.ts';

const database = new URL(process.env.JOURNAL_FIXTURE_DATABASE_URL ?? 'postgres://127.0.0.1:5432/journal_fixture');
if (database.hostname !== '127.0.0.1' || database.pathname !== '/journal_fixture' || database.search) {
  throw new Error('Use an isolated loopback database named journal_fixture.');
}
const users: CollectionConfig = { slug: 'users', auth: true, fields: [{ name:'role',type:'text' }] };
const config = buildConfig({
  secret: 'fixture-only-not-a-production-secret',
  admin: { user: 'users' },
  collections: [users, JournalAuthors, JournalPosts],
  db: postgresAdapter({ pool: { connectionString: database.href }, push: true }),
  typescript: { autoGenerate: false },
});
const payload = await getPayload({ config });
const collection = 'blog-authors';
try {
  const createUser = async (role: 'admin' | 'customer') => {
    const result = await payload.create({ collection:'users', overrideAccess:true,
      data:{ role, email:`${role}@example.invalid`, password:'fixture-only-password' } });
    return { ...result, collection:'users' } as never;
  };
  const admin = await createUser('admin');
  const customer = await createUser('customer');
  const draft = await payload.create({ collection, draft:true, overrideAccess:false, user:admin,
    data:{ slug:'atelier-fixture', displayName:'Atelier editorial', kind:'organization', bio:'Fixture only.' } });
  assert.equal(draft._status,'draft');
  assert.equal(projectJournalAuthor(draft),null);
  const editorDocs = await payload.find({ collection, draft:true, overrideAccess:false, user:admin });
  assert.equal(editorDocs.docs[0]?.displayName,'Atelier editorial');
  await assert.rejects(payload.find({ collection, draft:true, overrideAccess:false, user:customer }));
  await assert.rejects(payload.update({ collection, id:draft.id, overrideAccess:false, user:customer,
    data:{ displayName:'Unauthorized edit' } }));
  const updated = await payload.update({ collection, id:draft.id, draft:true, overrideAccess:false, user:admin,
    data:{ bio:'Updated draft only.' } });
  assert.equal(updated.bio,'Updated draft only.');
  assert.equal(projectJournalAuthor(updated),null);
  const post = await payload.create({ collection:'blog-posts', draft:true, overrideAccess:false, user:admin,
    data:{ slug:'reading-fixture', title:'Fixture story', language:'en', authors:[draft.id],
      sections:[{ paragraph:'A story saved only in the disposable test database.' }] } });
  const now = new Date('2026-12-04T12:00:00Z');
  assert.deepEqual(await listJournalPosts(payload, now), []);
  await assert.rejects(payload.update({ collection:'blog-posts', id:post.id, overrideAccess:false, user:admin,
    data:{ _status:'published' } }), /requires the editorial approval/);
  // Simulate older approved snapshots only in this disposable database. This
  // exercises the storefront read without unlocking real editorial publishing.
  await payload.db.drizzle.execute(sql`update blog_authors set _status='published' where id=${draft.id}`);
  await payload.db.drizzle.execute(sql`update blog_posts set _status='published',published_at='2026-12-05T00:00Z' where id=${post.id}`);
  assert.deepEqual(await listJournalPosts(payload, now), [], 'future stories are never read');
  await payload.db.drizzle.execute(sql`update blog_posts set published_at='2026-12-03T00:00Z' where id=${post.id}`);
  assert.equal((await listJournalPosts(payload, now))[0]?.slug,'reading-fixture');
  assert.deepEqual(await listJournalPosts(payload, now, { slug:'draft-not-found' }), []);
  const archive = await readJournalAuthor(payload, 'atelier-fixture', now);
  assert.equal(archive?.author.name,'Atelier editorial');
  assert.equal(archive?.stories[0]?.slug,'reading-fixture');
  console.log('Real SQL reads exclude drafts and future stories; published fixture index and author pages resolve.');
  console.log('Payload + scratch Postgres persisted authorized author drafts, denied customer read/edit, and kept both revisions private.');
} finally {
  await payload.destroy();
}
