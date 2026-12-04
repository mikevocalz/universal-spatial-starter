import assert from 'node:assert/strict';
import test from 'node:test';
import { projectJournalArticle } from './public-projection.ts';
import { journalArticleJsonLd, journalOrigin, journalRss } from './seo.ts';

const now = new Date('2026-12-04T12:00:00Z');
const author = { _status: 'published', displayName: 'Atelier editorial', slug: 'atelier', kind: 'organization', website: 'https://example.invalid/about' };
const story = projectJournalArticle({ _status: 'published', slug: 'oak', title: 'Oak </script><script>alert(1)</script> & ash',
  language: 'en', excerpt: 'Light & "grain"', publishedAt: '2026-11-09T12:00:00Z', authors: [author],
  sections: [{ paragraph: 'Text.' }] }, now)!;

test('JSON-LD matches the story and cannot close its script element', () => {
  const json = journalArticleJsonLd(story, 'https://shop.example');
  assert.doesNotMatch(json, /<\/?script/i);
  const data = JSON.parse(json);
  assert.equal(data['@type'], 'BlogPosting');
  assert.equal(data.headline, story.title);
  assert.equal(data.mainEntityOfPage, 'https://shop.example/blog/oak');
  assert.deepEqual(data.author, [{ '@type': 'Organization', name: 'Atelier editorial',
    url: 'https://shop.example/blog/author/atelier', sameAs: ['https://example.invalid/about'] }]);
  assert.equal(JSON.parse(journalArticleJsonLd(story, null)).url, undefined);
});

test('origin must be https (or local) and RSS escapes XML', () => {
  assert.equal(journalOrigin('http://shop.example'), null);
  assert.equal(journalOrigin('javascript:alert(1)'), null);
  assert.equal(journalOrigin(undefined), null);
  assert.equal(journalOrigin('https://shop.example/path'), 'https://shop.example');
  const rss = journalRss([story], 'https://shop.example');
  assert.match(rss, /<title>Oak &lt;\/script&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; ash<\/title>/);
  assert.match(rss, /<description>Light &amp; &quot;grain&quot;<\/description>/);
  assert.match(rss, /<pubDate>Mon, 09 Nov 2026 12:00:00 GMT<\/pubDate>/);
});
