'use client';
import { useRef, useState } from 'react';
import { EnrichedTextInput, type EnrichedTextInputInstance } from 'react-native-enriched-html';
import { Button } from '@acme/ui/admin/form-controls';
import { Section, Text } from '@acme/ui/html/host';
import { readJournalEditorHtml } from '../blog/editor-html.ts';

type Draft = ReturnType<typeof readJournalEditorHtml>;

export default function JournalParagraphEditor({ initial, locked, onApply, onCancel }: {
  initial: string;
  locked: boolean;
  onApply: (draft: Draft) => void;
  onCancel: () => void;
}) {
  const ref = useRef<EnrichedTextInputInstance>(null);
  const [defaultValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const loadedLock = useRef(locked);
  loadedLock.current = locked;
  async function apply() {
    if (pending.current || loadedLock.current) return;
    const editor = ref.current;
    if (!editor) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const draft = readJournalEditorHtml(await editor.getHTML());
      if (!draft.paragraph.trim()) throw new Error('Enter paragraph text before applying.');
      if (ref.current === editor && !loadedLock.current) onApply(draft);
    } catch {
      setError('Could not apply this paragraph. Use plain text or bold, italic, underline and line breaks, up to 3,200 characters.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <Section aria-label="Format paragraph">
    <EnrichedTextInput ref={ref} defaultValue={defaultValue} placeholder="Paragraph text" editable={!locked} linkRegex={null} />
    <Button title="Bold" onPress={() => ref.current?.toggleBold()} disabled={busy || locked} />
    <Button title="Italic" onPress={() => ref.current?.toggleItalic()} disabled={busy || locked} />
    <Button title="Underline" onPress={() => ref.current?.toggleUnderline()} disabled={busy || locked} />
    {error ? <Text role="alert">{error}</Text> : null}
    <Button title="Apply to draft" loading={busy} disabled={locked} onPress={() => void apply()} />
    <Button title="Cancel formatting" onPress={onCancel} disabled={busy} />
  </Section>;
}
