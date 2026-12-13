'use client';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { EnrichedTextInput, type EnrichedTextInputInstance } from 'react-native-enriched-html';
import { Button as FormButton } from '@acme/ui/admin/form-controls';
import { Button, Section, Text, View } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { readJournalEditorHtml } from '../blog/editor-html.ts';

type Draft = ReturnType<typeof readJournalEditorHtml>;
type FormatChange = NonNullable<ComponentProps<typeof EnrichedTextInput>['onChangeState']>;
const formats = [
  { name: 'bold', label: 'Bold', action: 'toggleBold' },
  { name: 'italic', label: 'Italic', action: 'toggleItalic' },
  { name: 'underline', label: 'Underline', action: 'toggleUnderline' },
] as const;
type Format = typeof formats[number]['name'];
type ToolbarState = Partial<Record<Format, { pressed: boolean; blocked: boolean }>>;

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
  const toolbarStore = useInstanceStore<{ toolbar: ToolbarState }>(() => ({ toolbar: {} }));
  const toolbar = useStore(toolbarStore, state => state.toolbar);
  const onChangeState = useCallback<FormatChange>(({ nativeEvent }) => {
    toolbarStore.setState({
      toolbar: Object.fromEntries(formats.map(({ name }) => [name, {
        pressed: nativeEvent[name].isActive,
        blocked: nativeEvent[name].isBlocking,
      }])),
    });
  }, [toolbarStore]);
  const pending = useRef(false);
  const loadedLock = useRef(locked);
  useLayoutEffect(() => { loadedLock.current = locked; }, [locked]);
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

  return <Section className="acme-admin" aria-label="Format paragraph">
    <EnrichedTextInput ref={ref} defaultValue={defaultValue} placeholder="Paragraph text"
      editable={!locked && !busy} autoFocus={!locked} linkRegex={null} onChangeState={onChangeState} />
    <View className="acme-journal-format-controls" role="group" aria-label="Paragraph formatting">
      {formats.map(({ name, label, action }) => (
        <Button key={name} type="button" className="acme-form-button acme-journal-format-toggle"
          aria-pressed={toolbar[name]?.pressed ?? false}
          disabled={busy || locked || toolbar[name]?.blocked}
          onPress={() => ref.current?.[action]()}>{label}</Button>
      ))}
    </View>
    {error ? <Text role="alert">{error}</Text> : null}
    <View className="acme-journal-format-controls">
      <FormButton title="Apply to draft" loading={busy} disabled={locked} onPress={() => void apply()} />
      <FormButton title="Cancel formatting" onPress={onCancel} disabled={busy} />
    </View>
  </Section>;
}
