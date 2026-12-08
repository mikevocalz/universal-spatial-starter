// This projection is intentionally independent of Payload auth/session documents.
import { imageRef } from '@acme/app/content/model';
import { JOURNAL_PARAGRAPH_MAX, normalizeJournalInlineFormat } from './inline-format.ts';
const keyPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const localePattern = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const slug = (value: unknown) => {
  const key = text(value, 81);
  return key.length <= 80 && keyPattern.test(key) ? key : '';
};
const date = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
  && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : '';
function publicWebsite(value: unknown) {
  try {
    const url = new URL(text(value, 400));
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Unsupported or malformed link. */ }
  return null;
}
export function projectJournalAuthor(input: unknown) {
  const doc = object(input);
  const name = text(doc.displayName, 120);
  const key = slug(doc.slug);
  if (doc._status !== 'published' || !key || !name ||
      (doc.kind !== 'person' && doc.kind !== 'organization')) return null;
  return { slug: key, name, kind: doc.kind, role: text(doc.displayRole, 100),
    bio: text(doc.bio, 1600), website: publicWebsite(doc.website) };
}

export function projectJournalArticle(input: unknown, now: Date) {
  const doc = object(input);
  const key = slug(doc.slug);
  const title = text(doc.title, 150);
  const publishedAt = date(doc.publishedAt);
  const modifiedAt = date(doc.contentModifiedAt);
  const language = text(doc.language, 40);
  if (doc._status !== 'published' || !key || !title || !publishedAt || !Number.isFinite(now.getTime()) ||
    new Date(publishedAt) > now || !localePattern.test(language)) return null;
  const authors = (Array.isArray(doc.authors) ? doc.authors : []).slice(0, 12).flatMap(author => {
    const publicAuthor = projectJournalAuthor(author);
    return publicAuthor ? [publicAuthor] : [];
  });
  if (!authors.length) return null;
  const body = (Array.isArray(doc.sections) ? doc.sections : []).slice(0, 80).flatMap(section => {
    const { heading, paragraph, inlineFormat } = object(section);
    const content = text(paragraph, JOURNAL_PARAGRAPH_MAX);
    if (!content) return [];
    // Approval hashes formatting against stored text. Never revive a stale run
    // that only matches after trimming or truncating the plain paragraph.
    const format = content === paragraph ? normalizeJournalInlineFormat(paragraph, inlineFormat) : null;
    return [{ heading: text(heading, 180), paragraph: content, ...(format ? { inlineFormat: format } : {}) }];
  });
  if (!body.length) return null;
  const words = body.reduce((sum, node) =>
    sum + node.paragraph.split(/\s+/u).length + (node.heading ? node.heading.split(/\s+/u).length : 0), 0);
  const cover = imageRef(doc.cover);
  return { ...(cover ? { cover } : {}), slug: key, title, deck: text(doc.deck, 240), excerpt: text(doc.excerpt, 400),
    language, publishedAt, modifiedAt: modifiedAt >= publishedAt && new Date(modifiedAt) <= now ? modifiedAt : publishedAt,
    readingMinutes: Math.max(1, Math.ceil(words / 220)), authors, body };
}
