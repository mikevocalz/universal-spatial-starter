import assert from 'node:assert/strict';
import { it } from 'node:test';
import { readJournalEditorHtml } from './editor-html.ts';

it('editor markup becomes exact plain text and typed formatting', () => {
  assert.deepEqual(readJournalEditorHtml('<p>Write &amp; save <b>this <em>now</em></b><br>done.</p>'), {
    paragraph:'Write & save this now\ndone.',
    inlineFormat:{ version:1, runs:[
      { text:'Write & save ', marks:0 }, { text:'this ', marks:1 },
      { text:'now', marks:3 }, { text:'\ndone.', marks:0 },
    ] },
  });
  assert.deepEqual(readJournalEditorHtml('<p>First paragraph.</p><p>Second paragraph.</p>'), {
    paragraph:'First paragraph.\nSecond paragraph.', inlineFormat:null,
  });
});

it('editor formatting outside the paragraph contract is not applied', () => {
  for (const fragment of ['<h2>Heading</h2>', '<p><code>Code</code></p>', '<p><span style="color:red">Red</span></p>', '<p><s>Strike</s></p>']) {
    assert.throws(() => readJournalEditorHtml(fragment));
  }
  assert.throws(() => readJournalEditorHtml('<p>' + 'a'.repeat(3201) + '</p>'), /3,200/);
});
