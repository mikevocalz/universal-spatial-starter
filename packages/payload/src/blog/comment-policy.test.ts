import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveCommentPlacement, parseCommentDraft, MAX_COMMENT_TEXT } from './comment-policy.ts';

const post = { id: '12', published: true, locked: false };
const root = { id: '100', postId: post.id, rootId: '100', depth: 0, visible: true, deleted: false };
const reply = { ...root, id: '101', depth: 1 };
const nested = { ...root, id: '102', depth: 2 };

test('accept text, one Klipy reference, or both', () => {
  assert.deepEqual(parseCommentDraft({ text: '  Lovely!  ' }), { ok: true, draft: { text: 'Lovely!', gifSlug: null } });
  assert.deepEqual(parseCommentDraft({ gifSlug: 'happy-dance-123' }), { ok: true, draft: { text: '', gifSlug: 'happy-dance-123' } });
  assert.deepEqual(parseCommentDraft({ text: 'Nice', gifSlug: 'happy-dance-123' }), { ok: true, draft: { text: 'Nice', gifSlug: 'happy-dance-123' } });
});

test('reject empty, excessive, malformed and spoofed content', () => {
  assert.deepEqual(parseCommentDraft({ text: '   ' }), { ok: false, reason: 'empty' });
  assert.equal(parseCommentDraft({ text: 'x'.repeat(MAX_COMMENT_TEXT) }).ok, true);
  assert.deepEqual(parseCommentDraft({ text: 'x'.repeat(MAX_COMMENT_TEXT + 1) }), { ok: false, reason: 'too-long' });
  for (const gifSlug of ['', '../escape', 'https://example.com/image.gif', ['abc'], 5]) {
    assert.deepEqual(parseCommentDraft({ gifSlug }), { ok: false, reason: 'invalid-gif' });
  }
  for (const value of [null, [], { text: 3 }, { text: 'Hi', author: 'another-user' }, { text: 'Hi', depth: 0 }, { text: 'Hi', status: 'visible' }]) {
    assert.deepEqual(parseCommentDraft(value), { ok: false, reason: 'invalid-input' });
  }
});

test('sign-in, publication and discussion lock are mandatory', () => {
  assert.deepEqual(deriveCommentPlacement(false, post, null, null), { ok: false, reason: 'sign-in' });
  assert.deepEqual(deriveCommentPlacement(true, null, null, null), { ok: false, reason: 'unavailable' });
  assert.deepEqual(deriveCommentPlacement(true, { ...post, published: false }, null, null), { ok: false, reason: 'unavailable' });
  assert.deepEqual(deriveCommentPlacement(true, { ...post, locked: true }, null, null), { ok: false, reason: 'locked' });
});

test('derive root, reply and nested reply; reject third reply level', () => {
  assert.deepEqual(deriveCommentPlacement(true, post, null, null), { ok: true, parentId: null, rootId: null, depth: 0 });
  assert.deepEqual(deriveCommentPlacement(true, post, root.id, root), { ok: true, parentId: root.id, rootId: root.id, depth: 1 });
  assert.deepEqual(deriveCommentPlacement(true, post, reply.id, reply), { ok: true, parentId: reply.id, rootId: root.id, depth: 2 });
  assert.deepEqual(deriveCommentPlacement(true, post, nested.id, nested), { ok: false, reason: 'maximum-depth' });
});

test('reject missing, foreign, hidden, deleted and malformed parents', () => {
  assert.deepEqual(deriveCommentPlacement(true, post, root.id, null), { ok: false, reason: 'invalid-parent' });
  for (const parent of [{ ...root, postId: '999' }, { ...root, id: 'wrong' }, { ...root, visible: false }, { ...root, deleted: true }, { ...root, depth: -1 }, { ...root, depth: 1.5 }, { ...root, depth: 3 }, { ...root, rootId: 'other-root' }, { ...root, depth: 1, rootId: root.id }]) {
    assert.deepEqual(deriveCommentPlacement(true, post, root.id, parent), { ok: false, reason: 'invalid-parent' });
  }
});
