// JSON only. The paragraph remains the source of truth for text and SEO.
export const JOURNAL_PARAGRAPH_MAX = 3200;
export const JOURNAL_INLINE_RUN_MAX = 512;

export type JournalInlineRun = { text: string; marks: number };
export type JournalParagraphFormat = { version: 1; runs: JournalInlineRun[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function exactKeys(value: Record<string, unknown>, a: string, b: string) {
  return Object.keys(value).length === 2
    && Object.hasOwn(value, a)
    && Object.hasOwn(value, b);
}

/** Reject stale formatting instead of substituting formatted text for the paragraph. */
export function normalizeJournalInlineFormat(text: unknown, raw: unknown): JournalParagraphFormat | null {
  if (typeof text !== 'string' || !text || text.length > JOURNAL_PARAGRAPH_MAX) return null;
  if (!isRecord(raw) || !exactKeys(raw, 'version', 'runs') || raw.version !== 1
      || !Array.isArray(raw.runs) || !raw.runs.length || raw.runs.length > JOURNAL_INLINE_RUN_MAX) return null;

  let offset = 0;
  let hasFormatting = false;
  const runs: JournalInlineRun[] = [];
  for (const item of raw.runs) {
    if (!isRecord(item) || !exactKeys(item, 'text', 'marks')) return null;
    const part = item.text;
    const marks = item.marks;
    if (typeof part !== 'string' || !part || part.length > text.length - offset
        || typeof marks !== 'number' || !Number.isInteger(marks) || marks < 0 || marks > 7
        || !text.startsWith(part, offset)) return null;
    offset += part.length;
    // The editor must not split a surrogate pair over a markup boundary.
    if (offset < text.length) {
      const prev = text.charCodeAt(offset - 1);
      const next = text.charCodeAt(offset);
      if (prev >= 0xd800 && prev <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) return null;
    }
    hasFormatting ||= marks !== 0;
    const last = runs.at(-1);
    if (last && last.marks === marks) last.text += part;
    else runs.push({ text: part, marks });
  }
  return hasFormatting && offset === text.length ? { version: 1, runs } : null;
}

function escapeText(text: string) {
  return text.replace(/[&<>'"]/g, char => {
    switch (char) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  }).replace(/\r\n?|\n/g, '<br>');
}

/** Value for the editor only; storefront rendering must use text runs, not HTML. */
export function journalEditorValue(text: string, raw: unknown): string {
  const format = normalizeJournalInlineFormat(text, raw);
  if (!format) return `<p>${escapeText(text)}</p>`;
  return '<p>' + format.runs.map(({ text: part, marks }) => {
    let result = escapeText(part);
    if (marks & 1) result = '<strong>' + result + '</strong>';
    if (marks & 2) result = '<em>' + result + '</em>';
    if (marks & 4) result = '<u>' + result + '</u>';
    return result;
  }).join('') + '</p>';
}
