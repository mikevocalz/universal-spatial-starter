import assert from 'node:assert/strict';
import test from 'node:test';
import { projectJournalArticle, projectJournalAuthor } from './public-projection.ts';
const now = new Date('2026-12-04T12:00:00Z');
const author = { _status: 'published', displayName: 'Atelier editorial', slug: 'atelier-editorial', kind: 'organization',
  authId: 'private', email: 'private@example.invalid', website: 'https://example.invalid/about' };
const article = { _status: 'published', slug: 'materials-in-daylight', title: 'Materials in daylight', language: 'en',
  publishedAt: '2026-11-09T12:00:00Z', contentModifiedAt: '2026-11-11T12:00:00Z',
  updatedAt: '2026-12-01T12:00:00Z', authors: [author], sections: [{ heading: 'Warm finishes', paragraph: 'Fixture only.' }] };
test('published coauthors are ordered while author records never include staff or login fields', () => {
  const result = projectJournalArticle({ ...article, authors: [author, { ...author, slug: 'draft', _status: 'draft' },
    { ...author, slug: 'second', kind: 'person' }] }, now)!;
  assert.deepEqual(result.authors.map(a => a.slug), ['atelier-editorial', 'second']);
  assert.doesNotMatch(JSON.stringify(result), /private|authId|email|_status/);
});
test('future, unpublished, empty, invalid routes and articles without visible authors stay private', () => {
  for (const change of [{ publishedAt: '2026-12-05T12:00:00Z' }, { _status: 'draft' }, { _status: undefined },
    { slug: '../unsafe' }, { sections: [] }, { authors: [1, { ...author, _status: 'draft' }] }]) {
    assert.equal(projectJournalArticle({ ...article, ...change }, now), null);
  }
});
test('draft autosave timestamp never becomes a public published content date', () => {
  assert.equal(projectJournalArticle(article, now)?.modifiedAt, '2026-11-11T12:00:00.000Z');
  assert.equal(projectJournalArticle({ ...article, contentModifiedAt: null }, now)?.modifiedAt, '2026-11-09T12:00:00.000Z');
  assert.equal(projectJournalArticle({ ...article, contentModifiedAt: '2026-12-10T12:00:00Z' }, now)?.modifiedAt,
    '2026-11-09T12:00:00.000Z');
});
test('only HTTPS author websites without credentials are accepted', () => {
  for (const website of ['javascript:alert(1)', 'https://user:pass@example.invalid', '//example.invalid', 'http://example.invalid']) {
    assert.equal(projectJournalAuthor({ ...author, website })?.website, null);
  }
});

test('projects only formatting that approval binds to the exact published paragraph', () => {
  const inlineFormat = { version: 1, runs: [{ text: 'Fixture', marks: 1 }, { text: ' only.', marks: 0 }] };
  const exact = { ...article.sections[0]!, inlineFormat };
  assert.deepEqual(projectJournalArticle({ ...article, sections: [exact] }, now)?.body[0]?.inlineFormat, inlineFormat);
  const stale = { ...exact, paragraph: ' Fixture only. ' };
  assert.equal(projectJournalArticle({ ...article, sections: [stale] }, now)?.body[0]?.inlineFormat, undefined);
  assert.equal(projectJournalArticle({ ...article, _status: 'draft', sections: [exact] }, now), null);
});
