import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { journalFingerprint } from './fingerprint.ts';
import { journalEditorValue, normalizeJournalInlineFormat } from './inline-format.ts';

test('preserves the exact legacy fingerprint and binds approved formatting changes', () => {
  const base = { slug: 'studio-note', title: 'Note', language: 'en', authors: [{ id: 42 }], sections: [{ heading: 'H', paragraph: 'Hello' }] };
  const expected = createHash('sha256').update(JSON.stringify(['studio-note','Note','','','en',['42'],[['H','Hello']]])).digest('hex');
  assert.equal(journalFingerprint(base), expected);
  const withMarks = (text: string, marks: number) => ({ ...base, sections: [{ ...base.sections[0]!, inlineFormat: { version: 1, runs: [{ text, marks }] } }] });
  assert.equal(journalFingerprint(withMarks('Hello', 0)), expected);
  assert.equal(journalFingerprint(withMarks('Wrong', 1)), expected);
  assert.notEqual(journalFingerprint(withMarks('Hello', 1)), expected);
  assert.notEqual(journalFingerprint(withMarks('Hello', 1)), journalFingerprint(withMarks('Hello', 2)));
  const same = { ...base, sections: [{ ...base.sections[0]!, inlineFormat: { version: 1, runs: [{ text: 'Hel', marks: 1 }, { text: 'lo', marks: 1 }] } }] };
  assert.equal(journalFingerprint(same), journalFingerprint(withMarks('Hello', 1)));
});

test('validates formatting against text positions and rejects malformed or oversized records', () => {
  const format = (...runs: unknown[]) => ({ version: 1, runs });
  assert.deepEqual(normalizeJournalInlineFormat('🪑 Oak', format({ text: '🪑', marks: 1 }, { text: ' ', marks: 0 }, { text: 'Oak', marks: 4 })), {
    version: 1, runs: [{ text: '🪑', marks: 1 }, { text: ' ', marks: 0 }, { text: 'Oak', marks: 4 }],
  });
  for (const bad of [
    format(), { version: 2, runs: [{ text: 'abc', marks: 1 }] }, format({ text: 'abc', marks: '1' }),
    format({ text: 'abc', marks: 8 }), format({ text: 'abc', marks: 1, style: 'color:red' }),
    format({ text: 'ab', marks: 1 }), format({ text: 'ac', marks: 1 }, { text: 'b', marks: 0 }),
    { ...format({ text: 'abc', marks: 1 }), hidden: true },
  ]) assert.equal(normalizeJournalInlineFormat('abc', bad), null);
  assert.equal(normalizeJournalInlineFormat('a'.repeat(3201), format({ text: 'a'.repeat(3201), marks: 1 })), null);
  assert.equal(normalizeJournalInlineFormat('a'.repeat(513), format(...Array.from({ length: 513 }, () => ({ text: 'a', marks: 1 })))), null);
  assert.equal(normalizeJournalInlineFormat('🪑', format({ text: '\ud83e', marks: 1 }, { text: '\ude91', marks: 2 })), null);
});

test('editor import wraps only validated marks and escapes literal text', () => {
  const plain = '<oak>&"\'\nash';
  assert.equal(journalEditorValue(plain, null), '<p>&lt;oak&gt;&amp;&quot;&#39;<br>ash</p>');
  assert.equal(journalEditorValue(plain, { version: 1, runs: [{ text: plain, marks: 7 }] }),
    '<p><u><em><strong>&lt;oak&gt;&amp;&quot;&#39;<br>ash</strong></em></u></p>');
});
