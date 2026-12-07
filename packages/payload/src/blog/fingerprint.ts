import { createHash } from 'node:crypto';
import { normalizeJournalInlineFormat } from './inline-format.ts';

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const relationId = (value: unknown) => {
  const id = typeof value === 'object' && value !== null ? record(value).id : value;
  return typeof id === 'number' || typeof id === 'string' ? String(id) : '';
};

/**
 * A hash of the fields a reader sees. Approval stores this value, so any edit
 * to copy, authors, language or address after approval blocks publishing
 * until someone approves the new revision.
 */
export function journalFingerprint(input: unknown): string {
  const doc = record(input);
  const sections = (Array.isArray(doc.sections) ? doc.sections : []).map((section) => {
    const { heading, paragraph, inlineFormat } = record(section);
    const format = normalizeJournalInlineFormat(paragraph, inlineFormat);
    const plain = [heading ?? '', paragraph ?? ''];
    // Legacy documents keep their original hash, including recorded approvals.
    return format ? [...plain, format] : plain;
  });
  const authors = (Array.isArray(doc.authors) ? doc.authors : []).map(relationId);
  const visible = [doc.slug, doc.title, doc.deck ?? '', doc.excerpt ?? '', doc.language, authors, sections];
  if (relationId(doc.cover)) visible.push(relationId(doc.cover));
  return createHash('sha256').update(JSON.stringify(visible)).digest('hex');
}
