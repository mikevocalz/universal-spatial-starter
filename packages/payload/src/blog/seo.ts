import type { projectJournalArticle } from './public-projection.ts';

type Story = NonNullable<ReturnType<typeof projectJournalArticle>>;

/** Canonical site origin for absolute URLs, or null when it is not configured. */
export function journalOrigin(value: string | undefined): string | null {
  try {
    const url = new URL(value ?? '');
    return url.protocol === 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * schema.org BlogPosting for one published story, serialized for a
 * `<script type="application/ld+json">` text child. `<` is escaped so story
 * text cannot close the script element.
 */
export function journalArticleJsonLd(story: Story, origin: string | null): string {
  const url = origin ? `${origin}/blog/${story.slug}` : undefined;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: story.title,
    ...(story.excerpt || story.deck ? { description: story.excerpt || story.deck } : {}),
    inLanguage: story.language,
    datePublished: story.publishedAt,
    dateModified: story.modifiedAt,
    ...(url ? { url, mainEntityOfPage: url } : {}),
    author: story.authors.map((author) => ({
      '@type': author.kind === 'organization' ? 'Organization' : 'Person',
      name: author.name,
      ...(origin ? { url: `${origin}/blog/author/${author.slug}` } : {}),
      ...(author.website ? { sameAs: [author.website] } : {}),
    })),
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

const xml = (value: string) => value.replace(/[<>&'"]/g, (c) =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] ?? c);

/** RSS 2.0 feed of published stories. Only absolute links, so it needs an origin. */
export function journalRss(stories: readonly Story[], origin: string): string {
  const items = stories.map((story) => [
    '<item>',
    `<title>${xml(story.title)}</title>`,
    `<link>${xml(`${origin}/blog/${story.slug}`)}</link>`,
    `<guid isPermaLink="true">${xml(`${origin}/blog/${story.slug}`)}</guid>`,
    `<pubDate>${new Date(story.publishedAt).toUTCString()}</pubDate>`,
    story.excerpt || story.deck ? `<description>${xml(story.excerpt || story.deck)}</description>` : '',
    ...story.authors.map((author) => `<dc:creator>${xml(author.name)}</dc:creator>`),
    '</item>',
  ].join('')).join('');
  return '<?xml version="1.0" encoding="UTF-8"?>' +
    '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>' +
    `<title>Atelier Journal</title><link>${xml(`${origin}/blog`)}</link>` +
    '<description>Stories on materials, spaces, and the art of living with design.</description>' +
    `${items}</channel></rss>`;
}
