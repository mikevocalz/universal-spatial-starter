import assert from 'node:assert/strict';
import test from 'node:test';
import { journalFingerprint } from './fingerprint.ts';
import { publicCommentAuthor } from './comments.ts';

const story = { slug: 'oak', title: 'Oak', language: 'en', authors: [{ id: 1, displayName: 'Atelier' }],
  sections: [{ id: 'a', heading: 'Morning', paragraph: 'Light.' }], updatedAt: '2026-12-01' };

test('approval fingerprint follows reader-visible content only', () => {
  const base = journalFingerprint(story);
  assert.equal(journalFingerprint({ ...story, updatedAt: '2026-12-04', authors: [1] }), base);
  assert.equal(journalFingerprint({ ...story, sections: [{ heading: 'Morning', paragraph: 'Light.' }] }), base);
  for (const change of [{ title: 'Oak!' }, { cover: 3 }, { slug: 'oak-2' }, { language: 'es' }, { authors: [2] },
    { sections: [{ heading: 'Morning', paragraph: 'Shade.' }] }, { excerpt: 'New' }]) {
    assert.notEqual(journalFingerprint({ ...story, ...change }), base);
  }
});

test('comment authors are shown by first name only', () => {
  assert.deepEqual(publicCommentAuthor({ name: 'Ana María López', email: 'ana@example.invalid', role: 'admin' }), { name: 'Ana', initials: 'A' });
  assert.deepEqual(publicCommentAuthor({ email: 'x@example.invalid' }), { name: 'Atelier reader', initials: 'A' });
  assert.deepEqual(publicCommentAuthor(7), { name: 'Atelier reader', initials: 'A' });
});
