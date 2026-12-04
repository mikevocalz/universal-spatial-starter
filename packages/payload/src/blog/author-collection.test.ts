import assert from 'node:assert/strict';
import test from 'node:test';
import { JournalAuthors } from './author-collection.ts';
type AccessRules = NonNullable<typeof JournalAuthors.access>;
function allowed(action: keyof AccessRules, user: unknown) {
  return JournalAuthors.access![action]!({ req: { user } } as never);
}
test('only editorial staff may read author administration; admin edits or publishes', async () => {
  for (const user of [null, { role: 'customer' }, { role: 'sales-rep' }, { role: 'ops' }]) {
    for (const action of ['read', 'readVersions', 'create', 'update', 'delete'] as const) {
      assert.equal(await allowed(action, user), false);
    }
  }
  assert.equal(await allowed('read', { role: 'merchandiser' }), true);
  assert.equal(await allowed('update', { role: 'merchandiser' }), false);
  assert.equal(await allowed('create', { role: 'admin' }), true);
  assert.equal(await allowed('update', { role: 'admin' }), true);
  assert.equal(await allowed('delete', { role: 'admin' }), false);
});
test('author editor has only public attribution controls and built-in drafts', () => {
  assert.deepEqual(JournalAuthors.fields.flatMap(field => 'name' in field ? [field.name] : []),
    ['displayName', 'slug', 'kind', 'displayRole', 'bio', 'website']);
  assert.ok(JournalAuthors.versions && typeof JournalAuthors.versions === 'object' && JournalAuthors.versions.drafts);
});
