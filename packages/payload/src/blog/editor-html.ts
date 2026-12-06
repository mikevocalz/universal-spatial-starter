import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import { JOURNAL_INLINE_RUN_MAX, JOURNAL_PARAGRAPH_MAX, normalizeJournalInlineFormat, type JournalInlineRun } from './inline-format.ts';

const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';
const INLINE_MARKS: Readonly<Record<string, number>> = { b:1, strong:1, i:2, em:2, u:4, span:0 };

/** Convert a bounded editor fragment to plain text and validated typed marks. Never save HTML. */
export function readJournalEditorHtml(html: string) {
  if (html.length > 48_000) throw new Error('This paragraph is too long.');
  const tree = parseFragment(html);
  const runs: JournalInlineRun[] = [];
  let length = 0;
  let nodes = 0;
  function append(text: string, marks: number) {
    if (!text) return;
    length += text.length;
    if (length > JOURNAL_PARAGRAPH_MAX) throw new Error('Use 3,200 characters or fewer.');
    const last = runs.at(-1);
    if (last && last.marks === marks) last.text += text;
    else runs.push({ text, marks });
    if (runs.length > JOURNAL_INLINE_RUN_MAX) throw new Error('This paragraph has too many formatting changes.');
  }
  function visit(node: DefaultTreeAdapterTypes.ChildNode, marks: number, depth: number) {
    if (++nodes > 512 || depth > 24) throw new Error('This paragraph has too much formatting.');
    if (node.nodeName === '#text' && 'value' in node) {
      append(node.value, marks);
      return;
    }
    if (!('tagName' in node) || node.namespaceURI !== HTML_NAMESPACE || node.attrs.length) {
      throw new Error('Only bold, italic, underline and line breaks are supported.');
    }
    if (node.tagName === 'br') { append('\n', marks); return; }
    const extra = INLINE_MARKS[node.tagName];
    if (extra === undefined || !Object.hasOwn(INLINE_MARKS, node.tagName)) throw new Error('Unsupported paragraph formatting.');
    for (const child of node.childNodes) visit(child, marks | extra, depth + 1);
  }
  tree.childNodes.forEach((node, i) => {
    if (!('tagName' in node) || node.tagName !== 'p' || node.namespaceURI !== HTML_NAMESPACE || node.attrs.length) {
      throw new Error('Expected an editor paragraph.');
    }
    if (i) append('\n', 0);
    for (const child of node.childNodes) visit(child, 0, 1);
  });
  const paragraph = runs.map(run => run.text).join('');
  const inlineFormat = normalizeJournalInlineFormat(paragraph, { version: 1, runs });
  if (runs.some(r => r.marks) && !inlineFormat) throw new Error('This formatting could not be applied.');
  return { paragraph, inlineFormat };
}
